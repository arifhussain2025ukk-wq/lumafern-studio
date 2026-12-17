# Lumafern Studio
Personal short video studio. Open https://arifhussain2025ukk-wq.github.io/lumafern-studio/ over HTTPS. Serve locally with python -m http.server 8000.

Shared mode sends text to black-forest-labs/FLUX.1-schnell and a starting frame plus prompt to zerogpu-aoti/wan2-2-fp8da-aoti-faster. Public GPU queues and availability vary. Do not submit sensitive content. No API keys belong in this repository.

## Free shared mode
No account setup is needed on the public editor. Pick a scene starter or enter a prompt. For image mode, choose a JPEG, WebP or PNG under 12 MB. The image is centre-cropped. The shared model controls final dimensions, so selected ratios are approximate. The three second landscape test produced 832 × 480 H.264 video at 16 fps. Clips are silent. Keep the tab open through the download. Stop waiting cancels the browser request only.

## Optional private Modal deployment (billable)
The public website works independently. The private route uses the official Wan-AI/Wan2.2-TI2V-5B-Diffusers weights and a single H100. It only starts for a valid studio password. Do not use account passwords or provider tokens as a studio password.

1. In Modal → Usage & Billing check available credits, set the workspace out-of-pocket spend limit to zero and confirm the setting before deploying. Only proceed if the account permits GPU access within your chosen allowance. Model storage, downloads, CPU and GPU time may consume credits. With low credit, use shared mode.
2. Create a Modal secret named lumafern-studio with a random STUDIO_PASSWORD (32+ ASCII characters). Set it in the Modal dashboard only.
3. From a trusted checkout in the VS Code terminal with Python 3.11+, run the following commands individually, completing the official browser authorisation. The prepare job caches the model on a Modal CPU worker. No model download to your laptop is needed.

```sh
python -m pip install "modal>=1.2,<2"
python -m modal setup
python -m modal run backend.py::prepare
python -m modal deploy backend.py
```

4. In the studio's Settings enter the HTTPS modal.run address printed by deploy and the separate studio password. The password stays in tab memory. Reload to clear it. Each submission may use credits. Never put keys into public files. If you fork the site, change allowed origins in backend.py. Remove the deployment and cached volume when no longer needed.

The HTML editor is public. The optional library lock protects only clips on this browser. It cannot hide uploaded data from a GPU provider. Each browser profile has a separate library. Clearing site data erases it. The private backend is separate from the public shared inference path.
