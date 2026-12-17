# Lumafern Studio
Personal short video studio. Open https://arifhussain2025ukk-wq.github.io/lumafern-studio/ over HTTPS. Serve locally with python -m http.server 8000.

Shared mode sends text to black-forest-labs/FLUX.1-schnell and a starting frame plus prompt to zerogpu-aoti/wan2-2-fp8da-aoti-faster. Public GPU queues and availability vary. Do not submit sensitive content. No API keys belong in this repository.

## Free shared mode
No account setup is needed on the public editor. Pick a scene starter or enter a prompt. For image mode, choose a JPEG, WebP or PNG under 12 MB. The image is centre-cropped. The shared model controls final dimensions, so selected ratios are approximate. The three second landscape test produced 832 × 480 H.264 video at 16 fps. Clips are silent. Keep the tab open through the download. Stop waiting cancels the browser request only.

## Optional private Modal deployment (billable)
The public website works independently. The private route uses the official Wan-AI/Wan2.2-TI2V-5B-Diffusers weights and a single H100. It only starts for a valid studio password. Do not use account passwords or provider tokens as a studio password.

### Windows setup

1. Confirm that Usage & Billing in Modal shows free credits and a $0 spend limit. The image build and inference consume resources. This version stores weights in the container image and creates no persistent Modal Volume.
2. Use Python 3.11 or 3.12. Download the repository ZIP and extract it, or open a current checkout. In the VS Code terminal run `.\start-modal.cmd` from the project directory. Alternatively double-click start-modal.cmd in File Explorer.
3. Sign in through the official Modal prompt for the intended workspace. The launcher creates a one-hour deployment token in a temporary configuration. Choose a separate studio password of 16 or more printable ASCII characters. Use a password manager. On repeat deployments enter the existing studio password, since the launcher never replaces an existing Modal secret.
4. Allow the cloud image build to finish. The launcher verifies the authenticated health endpoint and prints the HTTPS modal.run address. In Lumafern Settings enter that address and the studio password. Select Wan 2.2 5B and try a two-second clip. Reloading clears the password. GPU rendering starts only after submission.
5. If the deployment is interrupted, check Modal Apps and the build logs before trying again. Stop the app there when no longer needed. If you fork the project, change the allowed origin in backend.py.

The HTML editor is public. The optional library lock protects only clips in this browser. It cannot hide uploads from a GPU provider. Each browser has its own library. Clearing site data erases it. Never put secrets in GitHub.
