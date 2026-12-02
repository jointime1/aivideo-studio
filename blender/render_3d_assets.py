#!/usr/bin/env python3
"""Headless Blender 5.x script: generates a sleek Swiss-editorial 3D neural/token monolith
animation (obsidian dark + brushed titanium + signal-orange #E64002 glow)
and exports BOTH a high-res 3D MP4 loop (for Remotion / FFmpeg B-roll) AND a .glb model (for Three.js).

Usage:
  blender --background --python blender/render_3d_assets.py -- \
    --out-video work/blender_hero_3d.mp4 --out-glb studio/public/hero_monolith.glb --frames 120
"""

import argparse
import math
import sys
from pathlib import Path

import bpy


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--out-video", default="work/blender_hero_3d.mp4")
    p.add_argument("--out-glb", default="studio/public/hero_monolith.glb")
    p.add_argument("--frames", type=int, default=120)
    p.add_argument("--width", type=int, default=1920)
    p.add_argument("--height", type=int, default=1080)
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--codec", choices=["h264", "hevc"], default="h264")
    p.add_argument("--keep-frames", action="store_true", help="Keep intermediate PNG sequence")
    return p.parse_args(argv)


def detect_ffmpeg_vcodec(codec: str = "h264") -> list[str]:
    import subprocess

    enc_out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True).stdout
    if codec == "hevc":
        if "hevc_videotoolbox" in enc_out:
            return ["-c:v", "hevc_videotoolbox", "-q:v", "72", "-tag:v", "hvc1"]
        if "hevc_nvenc" in enc_out:
            return ["-c:v", "hevc_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "18", "-b:v", "0", "-tag:v", "hvc1"]
        return ["-c:v", "libx265", "-preset", "medium", "-crf", "18", "-tag:v", "hvc1"]
    if "h264_videotoolbox" in enc_out:
        return ["-c:v", "h264_videotoolbox", "-q:v", "72"]
    if "h264_nvenc" in enc_out:
        return ["-c:v", "h264_nvenc", "-preset", "p4", "-rc", "vbr", "-cq", "17", "-b:v", "0"]
    return ["-c:v", "libx264", "-preset", "medium", "-crf", "17"]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, base_color, metallic=0.0, roughness=0.35, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (*emission, 1.0)
    return mat


def build_scene(total_frames: int):
    scene = bpy.context.scene

    # World: deep obsidian
    world = bpy.data.worlds.new("SwissWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.012, 0.013, 0.018, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    # Materials matching slide palette (#0D0D0F obsidian, #E64002 signal orange, #EAEAEA Swiss white)
    mat_obsidian = make_material("Obsidian", (0.035, 0.038, 0.048), metallic=0.75, roughness=0.22)
    mat_titanium = make_material("Titanium", (0.62, 0.64, 0.68), metallic=0.92, roughness=0.26)
    mat_orange_glow = make_material(
        "SignalOrangeGlow",
        (0.90, 0.25, 0.01),
        metallic=0.2,
        roughness=0.15,
        emission=(1.0, 0.22, 0.01),
        emission_strength=6.0,
    )
    mat_white_glow = make_material(
        "SwissWhiteGlow",
        (0.95, 0.95, 0.97),
        metallic=0.1,
        roughness=0.2,
        emission=(0.95, 0.96, 1.0),
        emission_strength=1.8,
    )

    # Parent empty for clean turntable + breathing motion
    rig = bpy.data.objects.new("HeroRig", None)
    scene.collection.objects.link(rig)

    # Central kinetic core: stacked architectural routing slabs ("Frontier / Horses / Workers" tiers)
    tier_specs = [
        (0.0, 0.85, 0.85, 0.16, mat_orange_glow),   # Frontier core (top accent)
        (-0.42, 1.35, 1.35, 0.14, mat_obsidian),    # Workhorse tier
        (-0.82, 1.85, 1.85, 0.14, mat_obsidian),    # Worker tier
        (0.42, 1.15, 1.15, 0.09, mat_titanium),     # Upper telemetry ring
    ]
    slabs = []
    for idx, (z, sx, sy, sz, mat) in enumerate(tier_specs):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, z))
        obj = bpy.context.active_object
        obj.name = f"TierSlab_{idx}"
        obj.scale = (sx, sy, sz)
        bpy.ops.object.transform_apply(scale=True)
        bev = obj.modifiers.new(name="Bevel", type="BEVEL")
        bev.width = 0.035
        bev.segments = 3
        obj.data.materials.append(mat)
        obj.parent = rig
        slabs.append(obj)

    # Orbiting precision token nodes (small glowing cubes & metallic rings)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=2.35, minor_radius=0.025, major_segments=96, minor_segments=16, location=(0, 0, -0.15)
    )
    ring1 = bpy.context.active_object
    ring1.name = "OrbitRing_Outer"
    ring1.rotation_euler = (math.radians(22), math.radians(-14), 0)
    ring1.data.materials.append(mat_titanium)
    ring1.parent = rig

    bpy.ops.mesh.primitive_torus_add(
        major_radius=1.75, minor_radius=0.018, major_segments=84, minor_segments=16, location=(0, 0, 0.1)
    )
    ring2 = bpy.context.active_object
    ring2.name = "OrbitRing_Inner"
    ring2.rotation_euler = (math.radians(-30), math.radians(18), 0)
    ring2.data.materials.append(mat_orange_glow)
    ring2.parent = rig

    # Floating satellite token cubes
    num_tokens = 14
    for i in range(num_tokens):
        angle = (2.0 * math.pi * i) / num_tokens
        radius = 1.9 + (i % 3) * 0.42
        z = -0.9 + ((i * 0.37) % 1.9)
        bpy.ops.mesh.primitive_cube_add(
            size=0.14 if i % 3 != 0 else 0.20,
            location=(math.cos(angle) * radius, math.sin(angle) * radius, z),
        )
        tok = bpy.context.active_object
        tok.name = f"TokenNode_{i:02d}"
        tok.rotation_euler = (angle * 0.5, angle * 0.3, angle)
        tok.data.materials.append(mat_orange_glow if i % 4 == 0 else (mat_white_glow if i % 4 == 2 else mat_obsidian))
        tok.parent = rig

    # Subtle architectural grid floor
    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0, 0, -1.65))
    floor = bpy.context.active_object
    floor.name = "StudioFloor"
    floor.data.materials.append(make_material("FloorMat", (0.015, 0.016, 0.02), metallic=0.4, roughness=0.45))

    # Studio 3-point lighting
    def add_area_light(name, loc, rot_deg, energy, size, color):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        scene.collection.objects.link(lobj)

    add_area_light("KeyLight", (4.5, -4.0, 4.5), (55, 0, 45), 320, 3.0, (1.0, 0.96, 0.92))
    add_area_light("RimOrange", (-4.5, 3.8, 2.6), (72, 0, -135), 240, 2.5, (1.0, 0.35, 0.10))
    add_area_light("FillCool", (-3.5, -4.5, 1.8), (75, 0, -35), 110, 4.0, (0.65, 0.78, 1.0))

    # Camera with smooth cinematic drift
    cam_data = bpy.data.cameras.new("MainCamera")
    cam_data.lens = 50
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = 7.4
    cam_data.dof.aperture_fstop = 4.0
    cam = bpy.data.objects.new("MainCamera", cam_data)
    cam.location = (5.4, -5.6, 2.15)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Track camera to origin
    target = bpy.data.objects.new("CamTarget", None)
    target.location = (0, 0, -0.15)
    scene.collection.objects.link(target)
    con = cam.constraints.new(type="TRACK_TO")
    con.target = target
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"

    # Keyframe smooth seamless-style rotation & vertical breathing
    scene.frame_start = 1
    scene.frame_end = total_frames

    for f in (1, total_frames + 1):
        t = (f - 1) / total_frames
        rig.rotation_euler = (0, 0, t * math.pi * 2.0)
        rig.keyframe_insert(data_path="rotation_euler", frame=f)

    # Make rig rotation linear for buttery seamless loop
    if rig.animation_data and rig.animation_data.action:
        try:
            for fc in rig.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"
        except Exception:
            pass

    # Counter-rotate inner tiers & rings
    for idx, slab in enumerate(slabs):
        sign = 1 if idx % 2 == 0 else -1
        for f in (1, total_frames // 2, total_frames + 1):
            frac = (f - 1) / total_frames
            slab.location.z = tier_specs[idx][0] + math.sin(frac * 2 * math.pi + idx) * 0.08
            slab.rotation_euler.z = sign * frac * math.pi * 0.5
            slab.keyframe_insert(data_path="location", frame=f)
            slab.keyframe_insert(data_path="rotation_euler", frame=f)

    # Subtle camera elevation drift
    for f, z_val in [(1, 2.0), (total_frames // 2, 2.6), (total_frames + 1, 2.0)]:
        cam.location.z = z_val
        cam.keyframe_insert(data_path="location", frame=f)


def configure_render(width: int, height: int, fps: int, frames_dir: Path):
    scene = bpy.context.scene
    # Use EEVEE Next (super fast on Apple Silicon GPU, crisp PBR + glow)
    for engine in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            scene.render.engine = engine
            break
        except Exception:
            continue

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    frames_dir.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str((frames_dir / "frame_").resolve())

    # AgX color management
    try:
        scene.view_settings.view_transform = "AgX"
    except Exception:
        pass
    scene.view_settings.exposure = 0.25


def main():
    import subprocess

    args = parse_args()
    clear_scene()
    build_scene(args.frames)

    out_glb = Path(args.out_glb)
    out_glb.parent.mkdir(parents=True, exist_ok=True)
    try:
        bpy.ops.export_scene.gltf(filepath=str(out_glb.resolve()), export_format="GLB")
        print(f"[blender] Exported GLB -> {out_glb}")
    except Exception as e:
        print(f"[blender] GLB export note: {e}")

    out_video = Path(args.out_video)
    frames_dir = out_video.parent / f"_blender_frames_{out_video.stem}"
    configure_render(args.width, args.height, args.fps, frames_dir)
    print(f"[blender] Rendering {args.frames} frames ({args.width}x{args.height}@{args.fps}) -> {frames_dir}")
    bpy.ops.render.render(animation=True)

    out_video.parent.mkdir(parents=True, exist_ok=True)
    vcodec = detect_ffmpeg_vcodec(args.codec)
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-framerate", str(args.fps),
            "-i", str(frames_dir / "frame_%04d.png"),
            *vcodec,
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(out_video),
        ],
        check=True,
    )
    if not args.keep_frames:
        import shutil
        shutil.rmtree(frames_dir, ignore_errors=True)
    print(f"[blender] Done -> {out_video} ({vcodec[1]})")


if __name__ == "__main__":
    main()
