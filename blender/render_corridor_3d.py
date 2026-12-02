#!/usr/bin/env python3
"""Headless Blender 5.3 EEVEE Next script: renders a dark Swiss architectural
monolith corridor with signal-orange #E64002 volumetric light gates and brushed obsidian glass
— ideal cinema PBR background for IT Хозяева Chapter Bumpers & Metric Cards.
"""

import argparse
import math
import subprocess
import sys
from pathlib import Path
import bpy


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out-video", default="studio/public/blender_corridor_3d.mp4")
    p.add_argument("--frames", type=int, default=90)
    p.add_argument("--width", type=int, default=1920)
    p.add_argument("--height", type=int, default=1080)
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--codec", choices=["h264", "hevc"], default="h264")
    p.add_argument("--keep-frames", action="store_true", help="Keep intermediate PNG sequence")
    return p.parse_args(argv)


def detect_ffmpeg_vcodec(codec: str = "h264") -> list[str]:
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


def make_mat(name, color, metallic=0.5, roughness=0.25, emission=None, em_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission and em_strength > 0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_strength
    return m


def build_corridor(total_frames: int):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    world = bpy.data.worlds.new("CorridorWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.008, 0.009, 0.013, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    mat_obsidian = make_mat("Obsidian", (0.03, 0.033, 0.045), metallic=0.82, roughness=0.18)
    mat_floor = make_mat("WetObsidianFloor", (0.018, 0.02, 0.028), metallic=0.65, roughness=0.14)
    mat_titanium = make_mat("Titanium", (0.55, 0.58, 0.65), metallic=0.92, roughness=0.22)
    mat_orange = make_mat(
        "SignalOrange",
        (0.90, 0.25, 0.01),
        metallic=0.1,
        roughness=0.15,
        emission=(1.0, 0.22, 0.01),
        em_strength=7.5,
    )

    # Reflective obsidian floor
    bpy.ops.mesh.primitive_plane_add(size=40.0, location=(0, 8.0, -1.6))
    floor = bpy.context.active_object
    floor.data.materials.append(mat_floor)

    # Repeating architectural portal frames along +Y
    spacing = 2.6
    for i in range(10):
        y = i * spacing
        # Right-weighted sculptural monolith columns so left side stays clean for typography
        for side_x, sx in [(-3.4, 0.28), (2.2, 0.42), (3.6, 0.26)]:
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(side_x, y, 0.4))
            col = bpy.context.active_object
            col.scale = (sx, 0.35, 4.2)
            bpy.ops.object.transform_apply(scale=True)
            bev = col.modifiers.new("Bevel", "BEVEL")
            bev.width = 0.025
            bev.segments = 2
            col.data.materials.append(mat_obsidian if side_x != 3.6 else mat_titanium)

        # Overhead architectural beam
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.2, y, 2.55))
        beam = bpy.context.active_object
        beam.scale = (7.4, 0.24, 0.16)
        bpy.ops.object.transform_apply(scale=True)
        beam.data.materials.append(mat_obsidian)

        # Signal-orange light slit on alternating right portals
        if i % 2 == 1:
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(1.96, y - 0.18, 0.35))
            slit = bpy.context.active_object
            slit.scale = (0.045, 0.045, 3.6)
            bpy.ops.object.transform_apply(scale=True)
            slit.data.materials.append(mat_orange)

            ldata = bpy.data.lights.new(f"GateLight_{i}", type="AREA")
            ldata.energy = 120
            ldata.size = 1.6
            ldata.color = (1.0, 0.28, 0.04)
            lobj = bpy.data.objects.new(f"GateLight_{i}", ldata)
            lobj.location = (1.6, y - 0.3, 0.6)
            lobj.rotation_euler = (math.radians(85), 0, math.radians(65))
            scene.collection.objects.link(lobj)

    # Cool subtle fill light from top-left
    fill_d = bpy.data.lights.new("TopCool", type="AREA")
    fill_d.energy = 90
    fill_d.size = 6.0
    fill_d.color = (0.55, 0.72, 1.0)
    fill_o = bpy.data.objects.new("TopCool", fill_d)
    fill_o.location = (-2.0, 6.0, 4.0)
    scene.collection.objects.link(fill_o)

    # Camera smooth dolly forward along corridor
    cam_d = bpy.data.cameras.new("CorridorCam")
    cam_d.lens = 35
    cam_d.dof.use_dof = True
    cam_d.dof.focus_distance = 6.5
    cam_d.dof.aperture_fstop = 2.8
    cam = bpy.data.objects.new("CorridorCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    scene.frame_start = 1
    scene.frame_end = total_frames
    cam.rotation_euler = (math.radians(88), 0, math.radians(-6))
    for f, y_pos in [(1, -1.8), (total_frames + 1, -1.8 + spacing * 2)]:
        cam.location = (-0.55, y_pos, 0.15)
        cam.keyframe_insert(data_path="location", frame=f)

    if cam.animation_data and cam.animation_data.action:
        try:
            for fc in cam.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"
        except Exception:
            pass


def main():
    args = parse_args()
    build_corridor(args.frames)
    scene = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            scene.render.engine = eng
            break
        except Exception:
            continue
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.render.resolution_percentage = 100
    scene.render.fps = args.fps
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    try:
        scene.view_settings.view_transform = "AgX"
    except Exception:
        pass
    scene.view_settings.exposure = 0.35

    out_video = Path(args.out_video)
    frames_dir = Path("work/_blender_frames_corridor")
    frames_dir.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str((frames_dir / "frame_").resolve())

    bpy.ops.render.render(animation=True)
    out_video.parent.mkdir(parents=True, exist_ok=True)
    vcodec = detect_ffmpeg_vcodec(args.codec)
    subprocess.run(
        [
            "ffmpeg", "-y", "-framerate", str(args.fps),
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
    print(f"[blender] Rendered corridor PBR loop -> {out_video} ({vcodec[1]})")


if __name__ == "__main__":
    main()
