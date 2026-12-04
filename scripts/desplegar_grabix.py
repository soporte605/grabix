#!/usr/bin/env python3
"""Despliega Grabix (rama main) en el servidor de Contabo y verifica que quedó bien.

Uso (en tu PC, con OpenSSH instalado, desde la carpeta del repo):
    python scripts/desplegar_grabix.py
    python scripts/desplegar_grabix.py "C:\\ruta\\a\\contabo.local.env"

- Lee host, usuario, puerto y llave de grabix\\deploy\\contabo.local.env (nunca imprime secretos).
- Trabaja SOLO dentro de /opt/grabix. No toca SiloPro, FincaPro ni otros sitios.
- Te muestra el plan y espera que escribas SI para aprobar.
- Antes de cambiar nada respalda la base de datos en /opt/grabix/respaldos/antes-de-desplegar-*.sql.gz
  (guarda los últimos 10). Si el respaldo falla, no despliega.
- Al final revisa las migraciones: que todas estén aplicadas y que el esquema coincida con el código.
"""
import os
import re
import shlex
import subprocess
import sys
import time
from pathlib import Path

DIR = "/opt/grabix"
COMPOSE = "docker compose -p grabix -f docker-compose.prod.yml --env-file .env.produccion"


def buscar_env():
    if len(sys.argv) > 1:
        return Path(sys.argv[1])
    aqui = Path(__file__).resolve().parent
    candidatos = [
        Path.cwd() / "deploy" / "contabo.local.env",
        Path.cwd() / "grabix" / "deploy" / "contabo.local.env",
        aqui / "deploy" / "contabo.local.env",
        aqui / "grabix" / "deploy" / "contabo.local.env",
        aqui.parent / "deploy" / "contabo.local.env",
        Path.home() / "Desktop" / "Proyectos" / "grabix" / "deploy" / "contabo.local.env",
    ]
    for c in candidatos:
        if c.is_file():
            return c
    sys.exit("No encontré contabo.local.env. Pásalo como argumento: python desplegar_grabix.py RUTA")


def leer_env(ruta):
    datos = {}
    for linea in ruta.read_text(encoding="utf-8", errors="ignore").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#") or "=" not in linea:
            continue  # ignora líneas mal formadas (p. ej. "PUBLIC_KEY_MERCADO:")
        k, v = linea.split("=", 1)
        datos[k.strip().upper()] = v.strip().strip('"').strip("'")
    return datos


def tomar(datos, *pistas, excluir=()):
    for k, v in datos.items():
        if any(p in k for p in pistas) and not any(e in k for e in excluir) and v:
            return v
    return None


def correr(cmd, entrada=None):
    # Se envía como bytes con saltos LF: en Windows el modo texto añadiría \r y bash fallaría.
    datos = entrada.replace("\r\n", "\n").encode("utf-8") if entrada is not None else None
    r = subprocess.run(cmd, input=datos, capture_output=True)
    r.stdout = r.stdout.decode("utf-8", "replace").replace("\r", "")
    r.stderr = r.stderr.decode("utf-8", "replace").replace("\r", "")
    return r


def main():
    ruta = buscar_env()
    d = leer_env(ruta)
    host = tomar(d, "HOST", "IP", "SERVER", "SERVIDOR", excluir=("KEY", "PASS", "TOKEN"))
    user = tomar(d, "USER", "USUARIO") or "root"
    puerto = tomar(d, "PORT", "PUERTO") or "22"
    llave = tomar(d, "KEY", "LLAVE", "IDENTITY", excluir=("PASS", "MERCADO", "PUBLIC"))
    if not host:
        sys.exit("No encontré el host en el archivo .env.")
    if llave:
        llave = os.path.expanduser(llave)
        if not os.path.isabs(llave):
            llave = str(ruta.parent / llave)
        if not Path(llave).is_file():
            sys.exit("El archivo de la llave SSH no existe en la ruta indicada por el .env.")

    ssh = ["ssh", "-p", str(puerto), "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=accept-new",
           "-o", "ConnectTimeout=15"]
    if llave:
        ssh += ["-i", llave]
    ssh += [f"{user}@{host}"]

    def remoto(script):
        return correr(ssh + ["bash", "-s"], entrada="set -e\ncd %s\n%s\n" % (DIR, script))

    print("=== Despliegue de Grabix ===")
    print(f"Servidor : {user}@{host}:{puerto}  (llave: {'sí' if llave else 'agente SSH'})")
    print(f"Carpeta  : {DIR} (solo ahí)")
    print("Plan     : respaldo de la base + git pull de main + docker compose up -d --build + verificaciones")
    r = remoto("git log --oneline -1; git status --short | head -5")
    if r.returncode != 0:
        print("No pude conectar o leer el servidor:\n" + r.stderr.strip())
        sys.exit(1)
    print("Versión actual en producción:\n  " + r.stdout.strip().replace("\n", "\n  "))

    if input("\nEscribe SI para aprobar el despliegue: ").strip().upper() != "SI":
        sys.exit("Cancelado. No se hizo ningún cambio.")

    print("\n[1/4] Respaldando la base de datos...")
    r = remoto(f"""
set -o pipefail
mkdir -p respaldos
f=respaldos/antes-de-desplegar-$(date +%Y%m%d-%H%M%S).sql.gz
{COMPOSE} exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --routines --triggers --no-tablespaces "$MYSQL_DATABASE"' | gzip > "$f"
gzip -t "$f"
gunzip -c "$f" | tail -n 1 | grep -q 'Dump completed'
echo "Respaldo: $f ($(du -h "$f" | cut -f1))"
ls -1t respaldos/antes-de-desplegar-*.sql.gz | tail -n +11 | xargs -r rm -f
""")
    print(r.stdout.strip())
    if r.returncode != 0:
        print(r.stderr.strip())
        sys.exit("Falló el respaldo de la base de datos. No se desplegó nada; producción no cambió.")

    print("\n[2/4] Actualizando código...")
    r = remoto("git fetch origin main && git checkout main && git pull --ff-only origin main && git log --oneline -1")
    print(r.stdout.strip())
    if r.returncode != 0:
        print(r.stderr.strip())
        sys.exit("Falló la actualización del código. Producción no cambió.")

    print("\n[3/4] Construyendo y levantando contenedores (puede tardar unos minutos)...")
    r = remoto(f"{COMPOSE} up -d --build 2>&1 | tail -n 25")
    print(r.stdout.strip())
    if r.returncode != 0:
        print(r.stderr.strip())
        sys.exit("Falló docker compose.")

    print("\n[4/4] Esperando 40 s y verificando...")
    time.sleep(40)
    r = remoto(f"""
{COMPOSE} ps
echo '--- logs api ---'
{COMPOSE} logs --tail=30 api 2>&1 | tail -n 30
echo '--- HTTP ---'
for u in /aplicaciones/llaveros /aplicaciones/cajas /fuentes/Pacifico-Regular.ttf /api/publico/config; do
  printf '%s -> ' "$u"; curl -s -o /dev/null -w '%{{http_code}}\\n' "http://127.0.0.1:8081$u"
done
echo '--- llaveros ---'
curl -s http://127.0.0.1:8081/api/publico/herramientas/llaveros; echo
echo '--- migraciones ---'
{COMPOSE} exec -T api node node_modules/typeorm/cli.js migration:show -d dist/data-source.js 2>&1 | grep -E '\\[( |X)\\]' || true
echo '--- esquema vs. código ---'
{COMPOSE} exec -T api node node_modules/typeorm/cli.js schema:log -d dist/data-source.js 2>&1 | tail -n 40 || true
""")
    print(r.stdout.strip())
    codigos = re.findall(r"-> (\d{3})", r.stdout)
    http_ok = r.returncode == 0 and codigos and all(c == "200" for c in codigos)
    migraciones_ok = "[X]" in r.stdout and "[ ]" not in r.stdout and "schema is up to date" in r.stdout
    ok = http_ok and migraciones_ok
    if ok:
        print("\nLISTO: todo respondió 200 y la base de datos está al día. Grabix actualizado.")
    elif not http_ok:
        print("\nREVISA: alguna verificación no respondió 200 (mira los logs de arriba).")
    else:
        print("\nREVISA: el sitio responde, pero las migraciones no están al día (mira 'migraciones' y 'esquema' arriba).")
    sys.exit(0 if ok else 2)


if __name__ == "__main__":
    main()
