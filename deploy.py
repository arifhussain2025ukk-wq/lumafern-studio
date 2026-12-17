"""Run locally. Browser authentication and studio password never go to GitHub."""
import getpass
import os
import sys
import json
import urllib.request
import subprocess
import tempfile
import webbrowser
from pathlib import Path

def deploy():
    import modal
    from backend import app, api
    password = getpass.getpass("New studio password (16+ characters, ASCII, save in your password manager): ")
    if not password.isascii() or not password.isprintable() or len(password)<16 or password!=password.strip():
        sys.exit("Choose at least 16 printable ASCII characters without outer spaces.")
    if password != getpass.getpass("Repeat studio password: "):
        sys.exit("Passwords did not match.")
    modal.Secret.objects.create("lumafern-studio", {"STUDIO_PASSWORD": password},allow_existing=True,environment_name="main")
    with modal.enable_output():
        app.deploy(environment_name="main")
    url = api.get_web_url() or modal.Function.from_name("lumafern","api",environment_name="main").get_web_url()
    if not url or not url.startswith("https://") or not url.endswith(".modal.run"):
        sys.exit("Check the api URL in Modal Apps.")
    print("Studio backend:", url)
    request = urllib.request.Request(url+"/health",headers={"Authorization":"Bearer "+password})
    with urllib.request.urlopen(request,timeout=90) as r:
        if json.load(r).get("service")!="lumafern":
            sys.exit("Could not verify the backend.")
    print("Connection verified. In Settings enter the address above and your studio password.")
    webbrowser.open("https://arifhussain2025ukk-wq.github.io/lumafern-studio/")

if __name__ == "__main__":
    print("Choose the arifhussain2025ukk-wq workspace in Modal. This builds a GPU service using Modal credits.")
    with tempfile.TemporaryDirectory() as folder:
        os.environ["MODAL_CONFIG_PATH"]=str(Path(folder)/"profile.toml")
        for name in ("MODAL_TOKEN_ID","MODAL_TOKEN_SECRET","MODAL_PROFILE","MODAL_ENVIRONMENT"):
            os.environ.pop(name,None)
        subprocess.run([sys.executable,"-m","modal","token","new","--expires-in","1h"],check=True)
        deploy()
