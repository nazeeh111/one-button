import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let folder = URL(fileURLWithPath:CommandLine.arguments[1])
var payload=Data()
var kinds=["icp4","ic11","icp5","ic12","ic07","ic13","ic08","ic14","ic09","ic10"]
func chunk(_ type:String,_ contents:Data)->Data {
    var result=Data(type.utf8)
    var size=UInt32(contents.count+8).bigEndian
    withUnsafeBytes(of:&size){result.append(contentsOf:$0)}
    result.append(contents)
    return result
}
for base in [16,32,128,256,512] {
    for scale in 1...2 {
        let n = base * scale
        let ctx = CGContext(data:nil,width:n,height:n,bitsPerComponent:8,bytesPerRow:n*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
        let unit=CGFloat(n)/1024
        ctx.scaleBy(x:unit,y:unit)
        ctx.addPath(CGPath(roundedRect:CGRect(x:94,y:94,width:836,height:836),cornerWidth:190,cornerHeight:190,transform:nil))
        ctx.setFillColor(red:0.075,green:0.082,blue:0.105,alpha:1)
        ctx.fillPath()
        ctx.setStrokeColor(red:1,green:0.79,blue:0.28,alpha:1)
        ctx.setLineWidth(63)
        ctx.strokeEllipse(in:CGRect(x:252,y:252,width:520,height:520))
        ctx.setFillColor(red:1,green:0.79,blue:0.28,alpha:1)
        ctx.fillEllipse(in:CGRect(x:370,y:370,width:284,height:284))
        let suffix=scale==2 ? "@2x" : ""
        let url=folder.appendingPathComponent("icon_\(base)x\(base)\(suffix).png")
        let out=CGImageDestinationCreateWithURL(url as CFURL,UTType.png.identifier as CFString,1,nil)!
        CGImageDestinationAddImage(out,ctx.makeImage()!,nil)
        guard CGImageDestinationFinalize(out) else {fatalError("Could not write app icon.")}
        payload.append(chunk(kinds.removeFirst(),try Data(contentsOf:url)))
    }
}
try chunk("icns",payload).write(to:URL(fileURLWithPath:CommandLine.arguments[2]))
