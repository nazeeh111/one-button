"""Read optional, pinned third-party label sources. Nothing is downloaded."""
import hashlib
import json
from pathlib import Path
import sys
from xml.etree import ElementTree as ET

pinned={
    "git-labels.json":"35273737c149c3900286e92149fb88605670f3637b2b7d83288e7035cbfbb8d3",
    "krita.action":"422497cb30cfcfdf1aa30333b6b41f29c4a7bb41e56d3f6c1578b13aa020bb02",
    "GenericCommands.xcu":"b550c9af32c40a351010fd47d1528c583cd8143697914a87abff7f57de4536b7"
}
def read(folder,name):
    body=(folder/name).read_bytes()
    if hashlib.sha256(body).hexdigest()!=pinned[name]:
        raise ValueError("Check pinned input "+name)
    return body

def key(node):
    return next((v for k,v in node.attrib.items() if k.endswith("}name")),None)

def menus(folder):
    def clean(items):
        return [s for t in items if t and (s:=" ".join(t.split()))]
    git=json.loads(read(folder,"git-labels.json"))
    paint=ET.fromstring(read(folder,"krita.action"))
    office=ET.fromstring(read(folder,"GenericCommands.xcu"))
    git_labels=clean(v for k,v in git.items() if k.startswith("command.") and not k.endswith("qualifiedName"))
    krita=clean(act.findtext("text","").replace("&","") for act in paint.iter("Action"))
    generic=clean("".join(value.itertext()).replace("~","")
                  for group in office.iter("node") if key(group)=="Commands"
                  for cmd in group.findall("node")
                  for prop in cmd.findall("prop") if key(prop)=="Label"
                  for value in prop.findall("value") if value.get("{http://www.w3.org/XML/1998/namespace}lang")=="en-US")
    assert len(git_labels)==158 and len(krita)>100 and len(generic)>100
    return dict(vscode=git_labels,krita=krita,libreoffice=generic)

if __name__=="__main__":
    print(json.dumps(menus(Path(sys.argv[1])),ensure_ascii=False))
