"""Use a factory-startup Blender process. Only open the explicitly supplied GLB."""
from pathlib import Path
import json
import sys
import bpy

def main():
    folder = Path(sys.argv[sys.argv.index('--') + 1])
    expected = json.loads((folder/'samples.json').read_text())
    bpy.context.scene.render.fps = 24
    bpy.context.scene.render.fps_base = 1
    imported = bpy.ops.import_scene.gltf(filepath=str(folder/'motion.glb'))
    assert 'FINISHED' in imported
    actor = bpy.data.objects['One Button Motion']
    assert actor.animation_data and actor.children
    cam = bpy.data.objects['One Button Camera']
    assert cam.type == 'CAMERA' and cam.animation_data
    assert any(obj.type == 'LIGHT' and obj.name == 'Key' for obj in bpy.context.scene.objects)
    worst = 0
    for index, sec in enumerate(expected['times']):
        bpy.context.scene.frame_set(round(sec*24))
        x,y,z = expected['positions'][3*index:3*index+3]
        v = actor.matrix_world.translation
        error = max(abs(v[0]-x), abs(v[1]+z), abs(v[2]-y))
        worst = max(error,worst)
    print('GLB frames verified', len(expected['times']), 'max error', worst)
    assert worst < 0.0001, worst

if __name__ == '__main__':
    main()
