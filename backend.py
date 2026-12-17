"""Lumafern private GPU service. Deploy using the instructions in README.md."""
import modal
import os
import io
import hmac
import tempfile
from pathlib import Path

app = modal.App("lumafern")
cache = modal.Volume.from_name("lumafern-models", create_if_missing=True)
image = modal.Image.debian_slim(python_version="3.11").pip_install(
    "torch==2.8.0", "torchvision==0.23.0", "diffusers==0.36.0",
    "transformers==4.57.3", "accelerate==1.12.0", "sentencepiece",
    "imageio[ffmpeg]", "ftfy", "pillow", "protobuf"
).env({"HF_HOME": "/models"})
api_image = modal.Image.debian_slim(python_version="3.11").pip_install(
    "fastapi[standard]==0.116.1", "python-multipart>=0.0.20", "pillow"
)
model = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"

@app.function(image=image, volumes={"/models": cache}, timeout=1800)
def prepare():
    from huggingface_hub import snapshot_download
    snapshot_download(model, ignore_patterns=["*.bin","*.pth"])
    cache.commit()

@app.function(image=image, gpu="H100", volumes={"/models":cache},
              timeout=540, max_containers=1, scaledown_window=2, retries=0)
def render(prompt, negative, seconds, seed, portrait, picture):
    import torch
    from diffusers import WanPipeline, WanImageToVideoPipeline, AutoencoderKLWan
    from diffusers.utils import export_to_video
    from PIL import Image, ImageOps
    cls = WanImageToVideoPipeline if picture else WanPipeline
    vae = AutoencoderKLWan.from_pretrained(model, subfolder="vae",
                torch_dtype=torch.float32, local_files_only=True)
    pipe = cls.from_pretrained(model, vae=vae, torch_dtype=torch.bfloat16,
                              local_files_only=True).to("cuda")
    width,height = (704,1280) if portrait else (1280,704)
    options = {}
    if picture:
        options["image"] = ImageOps.fit(Image.open(io.BytesIO(picture)).convert("RGB"),(width,height))
    with torch.inference_mode():
        frames = pipe(prompt=prompt, negative_prompt=negative, width=width,
            height=height, num_frames=24*seconds+1, guidance_scale=5.0,
            num_inference_steps=30, generator=torch.Generator("cuda").manual_seed(seed),
            **options).frames[0]
    with tempfile.TemporaryDirectory() as tmp:
        path = str(Path(tmp)/"clip.mp4")
        export_to_video(frames, path, fps=24)
        return Path(path).read_bytes()

@app.function(image=api_image, secrets=[modal.Secret.from_name("lumafern-studio")],
              max_containers=1, timeout=55)
@modal.asgi_app()
def api():
    from fastapi import FastAPI, Form, File, UploadFile, HTTPException, Request, Response
    from fastapi.middleware.cors import CORSMiddleware
    from PIL import Image
    import time
    service = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    service.add_middleware(CORSMiddleware,
        allow_origins=["https://arifhussain2025ukk-wq.github.io","http://localhost:8000"],
        allow_headers=["Authorization","Content-Type"],allow_methods=["GET","POST"])
    key = os.environ["STUDIO_PASSWORD"].encode()
    if len(key)<16:
        raise ValueError("Use at least 16 characters for STUDIO_PASSWORD")
    def check(r):
        if not hmac.compare_digest(r.headers.get("authorization","").encode(),b"Bearer "+key):
            raise HTTPException(401,"Check your studio password")
    def sign(identity):
        return hmac.digest(key,identity.encode(),"sha256").hex()

    @service.post("/jobs")
    async def submit(request: Request, prompt: str=Form(...,min_length=1,max_length=900),
            negative:str=Form("",max_length=900), seconds:int=Form(...),
            seed:int=Form(...,ge=0,le=2147483647), w:int=Form(...), h:int=Form(...),
            image:UploadFile|None=File(None)):
        check(request)
        if seconds not in (2,3,5) or (w,h) not in [(1024,576),(576,1024)]:
            raise HTTPException(422,"Unsupported duration or aspect")
        raw=None
        if image:
            raw=await image.read(4000001)
            try:
                im=Image.open(io.BytesIO(raw))
                if len(raw)>4000000 or im.size!=(w,h) or im.format!="JPEG":
                    raise ValueError()
                im.verify()
            except Exception:
                raise HTTPException(400,"Invalid first frame")
        call=await render.spawn.aio(prompt,negative,seconds,seed,h>w,raw)
        identity=f"{call.object_id}.{int(time.time())}"
        return {"id":identity+"."+sign(identity)}

    @service.get("/jobs/{job}")
    async def result(request:Request,job:str):
        check(request)
        identity,_,signature=job.rpartition(".")
        if not signature.isascii() or not hmac.compare_digest(sign(identity),signature):
            raise HTTPException(404,"Invalid job")
        call,stamp=identity.split(".")
        if time.time()-int(stamp)>900:
            raise HTTPException(410,"Job expired")
        try:
            output=await modal.FunctionCall.from_id(call).get.aio(timeout=0)
        except TimeoutError:
            return Response(status_code=202)
        except Exception:
            raise HTTPException(502,"Check the render logs in Modal")
        return Response(content=output,media_type="video/mp4",headers={"Cache-Control":"no-store"})
    return service
