"""Render two 1280x720 screenshots + 1080p walkthrough video for PortPulse x ClearCustoms."""

from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
ASSETS.mkdir(exist_ok=True)


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = (
        ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"]
        if bold
        else ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"]
    )
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def mono(size: int) -> ImageFont.FreeTypeFont:
    for p in ["C:/Windows/Fonts/consolab.ttf", "C:/Windows/Fonts/consola.ttf"]:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return font(size)


def render_hero(out_path: Path) -> None:
    img = Image.new("RGB", (1280, 720), "#082F49")
    d = ImageDraw.Draw(img)

    d.rounded_rectangle([32, 28, 1248, 124], radius=16, fill="#0F172A", outline="#38BDF8", width=2)
    d.text((58, 42), "PortPulse Reefer Hub", font=font(34, True), fill="#38BDF8")
    d.text((435, 50), "x  ClearCustoms Tariff Oracle", font=font(28, True), fill="#2DD4BF")
    d.text((58, 90), "Cognizant Open Agentic Web Challenge  |  MVP Profile 0.3  |  nsdeploy-link/v1  |  BYOK Otari & OpenRouter", font=font(16), fill="#94A3B8")

    bays = [
        ("BAY-R1  Deep-Freeze Blast", "-25C to -15C", "$88.00 / 6h", "2x 440V Dual Plugs", "#38BDF8"),
        ("BAY-R2  GDP Pharma Iso-Bay", "+2C to +8C", "$115.00 / 6h", "1x UPS Isolated Unit", "#A78BFA"),
        ("BAY-R3  CA Fresh Produce", "+4C to +12C", "$64.00 / 6h", "2x O2/CO2 Purge", "#34D399"),
        ("BAY-R4  Seafood Export Row", "-20C to -12C", "$76.00 / 6h", "2x Dual Shore Ties", "#FBBF24"),
    ]
    x = 32
    for title, temp, fee, spec, col in bays:
        d.rounded_rectangle([x, 152, x + 286, 356], radius=14, fill="#0F172A", outline=col, width=2)
        d.text((x + 18, 170), title, font=font(19, True), fill=col)
        d.text((x + 18, 212), f"Temp Range : {temp}", font=font(17), fill="#E2E8F0")
        d.text((x + 18, 248), f"Berth Fee  : {fee}", font=font(17), fill="#E2E8F0")
        d.text((x + 18, 284), f"Spec       : {spec}", font=font(16), fill="#94A3B8")
        x += 310

    d.rounded_rectangle([32, 386, 1248, 684], radius=16, fill="#0B1220", outline="#2DD4BF", width=2)
    d.text((58, 408), "Linked Agent Mesh Architecture (2 Independent Live GitHub Pages Origins)", font=font(22, True), fill="#F8FAFC")
    lines = [
        "1. Primary Site (portpulse_reefer)    : https://briantrivo.github.io/portpulse-reefer-hub/",
        "2. Partner Site (clearcustoms_oracle) : https://briantrivo.github.io/clearcustoms-tariff-oracle/",
        "3. Discovery & Bridge Protocol        : .well-known/nsdeploy.json + links.json + bridge/action-bridge.html",
        "4. Visitor Consent Card               : <= 140-char PII-free partner query preview before cross-site read",
        "5. Irreversible <dialog> Gate         : reserve_reefer_bay & cancel_reefer_slot show version + fee before commit",
        "6. Automated Verification             : 15 / 15 Tests PASS across PortPulse (10) & ClearCustoms (5)",
    ]
    y = 454
    for ln in lines:
        d.text((58, y), ln, font=mono(17), fill="#BAE6FD")
        y += 36

    img.save(out_path)


def render_mesh(out_path: Path) -> None:
    img = Image.new("RGB", (1280, 720), "#042F2E")
    d = ImageDraw.Draw(img)

    d.rounded_rectangle([32, 28, 1248, 112], radius=16, fill="#0F172A", outline="#2DD4BF", width=2)
    d.text((58, 48), "Cross-Site Cold-Chain Delegation & Irreversible Safety Verification", font=font(28, True), fill="#F8FAFC")

    # Left: ClearCustoms Matrix
    d.rounded_rectangle([32, 138, 624, 684], radius=14, fill="#0F172A", outline="#0D9488", width=2)
    d.text((58, 160), "ClearCustoms Oracle Matrix (SG-PSA Green Lane)", font=font(21, True), fill="#2DD4BF")
    items = [
        ("HS-030617  Frozen Vannamei Shrimp (-18C)", "EVFTA / CPTPP: 0.0% Duty (vs 12.0% MFN) | 6h SLA"),
        ("HS-300241  Cold-Chain Biologics (2-8C)", "WTO Pharma Zero: 0.0% Duty | Priority 3h Tarmac SLA"),
        ("HS-020130  Chilled Boneless Beef (+2C)", "CPTPP Quota: 3.5% Duty (vs 14.0% MFN) | 8h BIP SLA"),
        ("HS-080450  Fresh Export Mangoes (+10C)", "RCEP / EVFTA: 0.0% Duty (vs 8.5% MFN) | 10h Phyto SLA"),
    ]
    y = 212
    for title, sub in items:
        d.rounded_rectangle([54, y, 600, y + 92], radius=10, fill="#09151A", outline="#115E59", width=1)
        d.text((70, y + 14), title, font=mono(16), fill="#5EEAD4")
        d.text((70, y + 48), sub, font=font(16), fill="#CBD5E1")
        y += 110

    # Right: Guardrails & Tests
    d.rounded_rectangle([656, 138, 1248, 684], radius=14, fill="#0F172A", outline="#38BDF8", width=2)
    d.text((682, 160), "Open Agentic Web Compliance & Tests", font=font(21, True), fill="#38BDF8")
    checks = [
        "[PASS] PortPulse validateNetwork(): 0 errors, external linked",
        "[PASS] ClearCustoms validateNetwork(): 0 errors, front_man ok",
        "[PASS] Bridge sandbox exposes read-only tools (callerOrigins *)",
        "[PASS] reserve_reefer_bay triggers <dialog> + price breakdown",
        "[PASS] cancel_reefer_slot discloses $12.00 demurrage (<2d)",
        "[PASS] Stale expectedVersion cleanly refused before commit",
        "[PASS] BAY-R2 Pharma GDP 1-unit capacity strictly enforced",
        "[PASS] FTA Cert drops HS-030617 duty 12.0% -> 0.0% cleanly",
        "[PASS] Out-of-scope billing / customs overrides refused",
        "VERIFIED: 15 / 15 AGENTIFIED WEB TESTS PASSED (0 FAILED)",
    ]
    y = 216
    for idx, ch in enumerate(checks):
        col = "#34D399" if idx == len(checks) - 1 else "#E2E8F0"
        d.text((682, y), ch, font=mono(15), fill=col)
        y += 44

    img.save(out_path)


def main() -> None:
    p1 = ASSETS / "portpulse_hero_1280x720.png"
    p2 = ASSETS / "portpulse_customs_mesh_1280x720.png"
    render_hero(p1)
    render_mesh(p2)

    s1 = ASSETS / "slide1.tmp.png"
    s2 = ASSETS / "slide2.tmp.png"
    Image.open(p1).resize((1920, 1080), Image.Resampling.LANCZOS).save(s1)
    Image.open(p2).resize((1920, 1080), Image.Resampling.LANCZOS).save(s2)
    out_mp4 = ASSETS / "portpulse_demo_1080p.mp4"
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-loop", "1", "-t", "9", "-i", str(s1),
        "-loop", "1", "-t", "9", "-i", str(s2),
        "-filter_complex", "[0:v]fps=30,format=yuv420p[v0];[1:v]fps=30,format=yuv420p[v1];[v0][v1]concat=n=2:v=1:a=0[v]",
        "-map", "[v]", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True)
    for tmp in (s1, s2):
        if tmp.exists():
            tmp.unlink()
    print("Rendered PortPulse media cleanly!")


if __name__ == "__main__":
    main()
