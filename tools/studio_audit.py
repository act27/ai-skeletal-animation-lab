"""Read-only structure audit for Snow Rig / Rain Rig (CC) Blender Foundation | studio.blender.org.

Run using Blender 5.3.1, --background --factory-startup --disable-autoexec
--offline-mode --python-exit-code 1 --python tools/studio_audit.py -- Snow (or Rain).
No source scene or Python text is opened, evaluated, copied to output or executed.
"""
import hashlib
import json
from collections import Counter
from pathlib import Path
from zipfile import ZipFile
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".local/studio"
sample = sys.argv[-1]
if sample not in ("Snow", "Rain"):
    raise ValueError("在脚本路径后加 -- Snow 或 -- Rain")
OUT = ROOT / f"实验/Studio-{sample}.json"
ARCHIVE = CACHE / "snow_v42.zip"
MODEL = CACHE / "snow_v4.2.blend"
URL = "https://studio.blender.org/characters/snow/v4/"
CREDIT = "Snow Rig (CC) Blender Foundation | studio.blender.org"
SHA_ZIP = "98d58ef3a07083ede14140bc462cccb55d317062846aa0eb652d2e4a7ac422a6"
SHA_BLEND = "80fd0a81bca90f0efdcdcb98422df0e198ae57f4a1c239e13fb795922779b1fc"
MEMBER = "Snow/snow_v4.2.blend"
if sample == "Rain":
    ARCHIVE = ROOT / ".local/samples/rain.zip"
    MODEL = CACHE / "rain_v3.2.blend"
    URL = "https://studio.blender.org/characters/rain/v3/"
    CREDIT = "Rain Rig (CC) Blender Foundation | studio.blender.org"
    SHA_ZIP = "80217f163f6392dc829233d63c2cfb5e1376775bc34101ad14f39631fea70d24"
    SHA_BLEND = "831ab6d837c679040285862b15dc9ee5180b018442a88aeaf92aaa7509b80258"
    MEMBER = "Rain v3.3/rain_v3.2.blend"
WEIGHT_EPS = 1e-6
MOVE_EPS = 1e-5


def checked(data, expected):
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError("不同版本或文件不完整。请先独立核对来源，不覆写已有结果")
    return data


def load_library():
    if (not {"--factory-startup", "--disable-autoexec", "--offline-mode"}.issubset(sys.argv)
            or bpy.context.preferences.filepaths.use_scripts_auto_execute
            or bpy.app.online_access or not bpy.app.background):
        raise RuntimeError("需要出厂配置、禁用脚本与离线后台模式")
    if not MODEL.exists():
        checked(ARCHIVE.read_bytes(), SHA_ZIP)
        with ZipFile(ARCHIVE) as archive:
            data = checked(archive.read(MEMBER), SHA_BLEND)
        CACHE.mkdir(exist_ok=True, parents=True)
        with MODEL.open("xb") as out:
            out.write(data)
    checked(MODEL.read_bytes(), SHA_BLEND)
    # Link IDs only. Nothing is inserted into a scene or evaluated via depsgraph.
    with bpy.data.libraries.load(str(MODEL), link=True) as (src, dst):
        if src.libraries:
            raise RuntimeError("外部链接不在本次审计范围内")
        source = dict(credit=CREDIT, zip_member=MEMBER, url=URL, license="https://creativecommons.org/licenses/by/4.0/",
                      zip_sha256=SHA_ZIP, blend_sha256=SHA_BLEND, version=src.version,
                      action_blocks=len(src.actions), text_blocks=len(src.texts), object_blocks=len(src.objects))
        dst.objects = list(src.objects)
    return source, sorted(dst.objects, key=lambda o: o.name)


def drivers(data):
    return len(data.animation_data.drivers) if data and data.animation_data else 0


def audit_rig(obj):
    bones = obj.data.bones
    constraints = Counter(c.type for p in obj.pose.bones for c in p.constraints)
    return dict(bones=len(bones), deform_flags=sum(b.use_deform for b in bones),
                segmented_deform=sum(b.use_deform and b.bbone_segments > 1 for b in bones),
                collections={c.name: len(c.bones) for c in obj.data.collections_all},
                constraints=dict(constraints), object_drivers=drivers(obj))


def audit_weights(obj, rig):
    # Ignore mask and helper groups. Count stored positive weights on deform bones only.
    indices = {g.index: g.name for g in obj.vertex_groups
               if (b := rig.data.bones.get(g.name)) and b.use_deform}
    used = set()
    hist = Counter()
    residuals, sums = {4: [], 8: [], 12: []}, []
    inv_masks = {m.vertex_group: obj.vertex_groups[m.vertex_group].index for m in obj.modifiers
                 if m.type == 'MASK' and m.invert_vertex_group and m.show_viewport
                 and m.vertex_group in obj.vertex_groups}
    missing = Counter()
    for v in obj.data.vertices:
        weights = []
        for g in v.groups:
            if g.group in indices and g.weight > WEIGHT_EPS:
                weights.append(g.weight)
                used.add(indices[g.group])
        hist[len(weights)] += 1
        if weights:
            sums.append(sum(weights))
            for cap, items in residuals.items():
                items.append(sum(sorted(weights, reverse=True)[cap:]) / sums[-1])
        else:
            for group,index in inv_masks.items():
                if any(g.group==index and g.weight>WEIGHT_EPS for g in v.groups):
                    missing[group]+=1
    data = dict(rig=rig.name, zero_influence_with_inverted_mask=dict(missing), groups_matching_deform=len(indices), groups_used=len(used),
                influences=dict(sorted(hist.items())), vertices_weighted=len(sums),
                vertices_over_four=sum(n for i,n in hist.items() if i > 4))
    if sums:
        data.update(sum_min=min(sums), sum_max=max(sums),
                    sum_deviation_over_001=sum(abs(x-1)>0.001 for x in sums),
                    truncation={cap: dict(p95=float(np.percentile(items,95)), worst=max(items),
                                         above_1pct=sum(x > 0.01 for x in items),
                                         above_5pct=sum(x > 0.05 for x in items))
                                for cap,items in residuals.items()})
    return data, used


def coords(block):
    out = np.empty(len(block.data)*3, dtype=np.float32)
    block.data.foreach_get("co",out)
    return out.reshape(-1,3).astype(np.float64)


def audit_shapes(obj):
    mesh=obj.data
    keys = mesh.shape_keys
    if not keys:
        return {}
    edges = np.empty(len(mesh.edges)*2, dtype=np.int32)
    mesh.edges.foreach_get("vertices", edges)
    a,b = edges.reshape(-1,2).T
    rows, masks = {}, {}
    for shape in list(keys.key_blocks)[1:]:
        base, sample = coords(shape.relative_key), coords(shape)
        raw = np.linalg.norm(sample-base, axis=1)
        if shape.vertex_group:
            mask = obj.vertex_groups.get(shape.vertex_group)
            if mask is None:
                raise ValueError(shape.name+" mask missing")
            weights = np.zeros(len(raw))
            for v in mesh.vertices:
                for g in v.groups:
                    if g.group == mask.index:
                        weights[v.index] = g.weight
            sample = base + weights[:,None]*(sample-base)
        diff = np.linalg.norm(sample-base, axis=1)
        moved = diff > MOVE_EPS
        lengths = np.linalg.norm(base[a]-base[b],axis=1)
        valid = (lengths > MOVE_EPS) & (moved[a] | moved[b])
        lengths_changed = np.linalg.norm(sample[a]-sample[b],axis=1)
        stretch = np.abs(lengths_changed[valid]/lengths[valid]-1)
        rows[shape.name] = dict(reference=shape.relative_key.name,
                                mask=shape.vertex_group, muted=shape.mute,
                                raw_changed=int((raw>MOVE_EPS).sum()), masked_changed=int(moved.sum()),
                                changed_edge_strain_abs_p95=float(np.percentile(stretch,95)) if stretch.size else None)
        masks[shape.name]=moved
    # Demonstrate potential interaction of two nonexclusive controls without evaluating drivers.
    overlap = []
    for x,y in [('RIG-snow-LipsUp.L','RIG-snow-LipsWide.L'),
                ('LipsUp.L', 'LipsWide.L'), ('Elbow1.L', 'Elbow2.L'),
                ('Thigh_Fwd.L','Thigh_Fwd_Ext.L'), ('Ribcage_Fwd','Ribcage_Fwd_Ext'),
                ('ElbowsBend.L','ElbowsBendExt.L'), ('LegsFwd.L','LegsFwdExt.L')]:
        if x in masks and y in masks:
            overlap.append(dict(keys=[x,y],shared_vertices=int((masks[x] & masks[y]).sum()),
                                union_vertices=int((masks[x] | masks[y]).sum())))
    return dict(relative=keys.use_relative, non_basis=len(rows), drivers=drivers(keys),
                data=rows, overlap=overlap)


def audit():
    source, objects = load_library()
    rigs, meshes, used = {}, {}, set()
    for obj in objects:
        if obj.type == "ARMATURE":
            rigs[obj.name] = audit_rig(obj)
        if obj.type != "MESH" or not obj.name.startswith("GEO-"):
            continue
        mesh = obj.data
        entry = dict(vertices=len(mesh.vertices),faces=len(mesh.polygons),
                     quads=sum(len(p.vertices)==4 for p in mesh.polygons),uv_layers=len(mesh.uv_layers),
                     vertex_groups=len(obj.vertex_groups),
                     modifiers=[dict(type=m.type, viewport=m.show_viewport, render=m.show_render) for m in obj.modifiers], shapes=audit_shapes(obj))
        for m in obj.modifiers:
            if m.type=="ARMATURE" and m.object and m.use_vertex_groups:
                entry["preserve_volume"]=m.use_deform_preserve_volume
                entry["weights"], names=audit_weights(obj, m.object)
                used.update((m.object.name,name) for name in names)
            if m.type=="SURFACE_DEFORM":
                entry["surface_target"]=m.target.name if m.target else None
        meshes[obj.name]=entry
    if not meshes or not rigs:
        raise RuntimeError("数据不完整")
    checked(MODEL.read_bytes(), SHA_BLEND)
    result = dict(source=source, blender=bpy.app.version_string,
                  binary=bpy.app.build_hash.decode(), scripts_enabled=False, offline=True,
                  weight_epsilon=WEIGHT_EPS, displacement_epsilon=MOVE_EPS,
                  weighted_deform_bones_unique=len(used), rigs=rigs, meshes=meshes)
    OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False)+"\n", encoding="utf-8")
    print(CREDIT, len(meshes), "GEO meshes", len(used), "weighted bones")


audit()
