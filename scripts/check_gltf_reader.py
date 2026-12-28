"""Validate with Blender's own glTF reader without initializing a GPU or bpy."""
import sys
import types
import json
from pathlib import Path
import numpy as np

root = Path(sys.argv[1])
folder = Path(sys.argv[2])
# Register a namespace for the importer's pure file I/O modules only.
# Running the parent add-on initializer would register Blender UI panels.
package = types.ModuleType("io_scene_gltf2")
package.__path__ = [str(root)]
sys.modules[package.__name__] = package
from io_scene_gltf2.io.imp.gltf2_io_gltf import glTFImporter
from io_scene_gltf2.io.imp.gltf2_io_binary import BinaryData

src = glTFImporter(str(folder / 'motion.glb'), {'import_user_extensions': []})
src.read()
src.checks()
tracks = json.loads((folder / 'samples.json').read_text())
assert src.data.cameras[0].type == 'perspective'
assert src.data.nodes[0].name == 'One Button Motion'
assert len(src.data.meshes[0].primitives) == 3
assert len(src.data.animations) == 1
animation = src.data.animations[0]
streams = {(0,'translation'):'positions',(0,'rotation'):'rotation',(0,'scale'):'scale',(2,'translation'):'view'}
for c in animation.channels:
    sampler = animation.samplers[c.sampler]
    key = streams.pop((c.target.node, c.target.path))
    t = BinaryData.decode_accessor(src, sampler.input).reshape(-1)
    v = BinaryData.decode_accessor(src, sampler.output)
    np.testing.assert_allclose(t, tracks['times'], rtol=1e-6, atol=1e-6)
    np.testing.assert_allclose(v.ravel(), tracks[key], rtol=1e-6, atol=1e-6)
    if key == 'rotation':
        np.testing.assert_allclose(np.linalg.norm(v, axis=1), 1, rtol=1e-6)
    print(key, len(t), 'samples decoded. Maximum absolute error', np.max(np.abs(v.ravel()-tracks[key])))
assert not streams
print('Blender glTF reader passed. Scene creation and rendering are separate checks.')
