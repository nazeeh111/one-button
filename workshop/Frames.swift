// Small offscreen interpreter for the trusted Ink Tide canvas score.
// Input is emitted only by scripts/ink-film.js. No browser or live screen.
import Foundation
import CoreGraphics
import CoreText
import ImageIO
import UniformTypeIdentifiers

let space=CGColorSpace(name:CGColorSpace.sRGB)!
func bitmap(_ w:Int,_ h:Int)->CGContext{
    let ctx=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:space,
                      bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue)!
    ctx.translateBy(x:0,y:CGFloat(h))
    ctx.scaleBy(x:1,y:-1)
    return ctx
}
var palette=[String:CGColor]()
func rgba(_ source:String)->CGColor {
    if let cached=palette[source] {return cached}
    var hex=String(source.dropFirst())
    if hex.count==3 {hex=hex.map{String(repeating:$0,count:2)}.joined()}
    precondition((hex.count==6 || hex.count==8) && source.hasPrefix("#"))
    let word=UInt32(hex+(hex.count==6 ? "ff":""),radix:16)!
    let components=[24,16,8,0].map{CGFloat((word >> $0)&255)/255}
    let color=CGColor(colorSpace:space,components:components)!
    palette[source]=color
    return color
}
func value(_ n:Any)->CGFloat {CGFloat((n as! NSNumber).doubleValue)}
func fill(_ g:CGContext,_ style:Any){
    if let tone=style as? String {
        g.setFillColor(rgba(tone)); g.fillPath(); return
    }
    let p=style as! [String:Any]
    let stops=p["stops"] as! [[Any]]
    let points=stops.map{value($0[0])}
    let colors=stops.map{rgba($0[1] as! String)}
    let grad=CGGradient(colorsSpace:space,colors:colors as CFArray,locations:points)!
    let a=(p["args"] as! [NSNumber]).map{CGFloat($0.doubleValue)}
    g.saveGState()
    g.clip()
    if a.count==4 {
        g.drawLinearGradient(grad,start:CGPoint(x:a[0],y:a[1]),end:CGPoint(x:a[2],y:a[3]),options:[.drawsBeforeStartLocation,.drawsAfterEndLocation])
    }else{
        g.drawRadialGradient(grad,startCenter:CGPoint(x:a[0],y:a[1]),startRadius:a[2],endCenter:CGPoint(x:a[3],y:a[4]),endRadius:a[5],options:[])
    }
    g.restoreGState()
}
func label(_ g:CGContext,_ op:[Any]){
    let source=op[1] as! String
    let font=CTFontCreateWithName((value(op[5])>550 ? "HelveticaNeue-Bold":"HelveticaNeue-Medium") as CFString,value(op[4]),nil)
    let attributes:[NSAttributedString.Key:Any]=[
        NSAttributedString.Key(kCTFontAttributeName as String):font,
        NSAttributedString.Key(kCTForegroundColorAttributeName as String):rgba(op[6] as! String)]
    let line=CTLineCreateWithAttributedString(NSAttributedString(string:source,attributes:attributes))
    let width=CGFloat(CTLineGetTypographicBounds(line,nil,nil,nil))
    let offset=op[7] as! String=="center" ? width/2:0
    let baseline=op[8] as! String=="middle" ? CTFontGetCapHeight(font)/2:0
    g.saveGState()
    g.translateBy(x:value(op[2])-offset,y:value(op[3])+baseline)
    g.scaleBy(x:1,y:-1)
    g.textMatrix = .identity
    g.textPosition = .zero
    CTLineDraw(line,g)
    g.restoreGState()
}
var cache=[Int:CGImage]()
func draw(_ ops:[[Any]], _ g:CGContext){
    var style:Any="#000000"
    var stack=[Any]()
    g.saveGState()
    for op in ops {
        func n(_ i:Int)->CGFloat {value(op[i])}
        func p(_ i:Int)->CGPoint {CGPoint(x:n(i),y:n(i+1))}
        switch op[0] as! String {
        case "save":g.saveGState();stack.append(style)
        case "restore":g.restoreGState();style=stack.removeLast()
        case "translate":g.translateBy(x:n(1),y:n(2))
        case "scale":g.scaleBy(x:n(1),y:n(2))
        case "rotate":g.rotate(by:n(1))
        case "lineWidth":g.setLineWidth(n(1))
        case "lineCap":g.setLineCap(.round)
        case "globalAlpha":g.setAlpha(n(1))
        case "fillStyle":style=op[1]
        case "strokeStyle":g.setStrokeColor(rgba(op[1] as! String))
        case "beginPath":g.beginPath()
        case "moveTo":g.move(to:p(1))
        case "lineTo":g.addLine(to:p(1))
        case "quadraticCurveTo":g.addQuadCurve(to:p(3),control:p(1))
        case "bezierCurveTo":g.addCurve(to:p(5),control1:p(1),control2:p(3))
        case "closePath":g.closePath()
        case "arc":
            precondition(n(4)==0 && abs(n(5)-2*CGFloat.pi)<0.000001)
            g.addEllipse(in:CGRect(x:n(1)-n(3),y:n(2)-n(3),width:2*n(3),height:2*n(3)))
        case "ellipse":
            precondition(n(6)==0 && abs(n(7)-2*CGFloat.pi)<0.000001)
            g.saveGState();g.translateBy(x:n(1),y:n(2));g.rotate(by:n(5))
            g.addEllipse(in:CGRect(x:-n(3),y:-n(4),width:2*n(3),height:2*n(4)))
            g.restoreGState()
        case "fill":fill(g,style)
        case "stroke":g.strokePath()
        case "roundRect":
            g.addPath(CGPath(roundedRect:CGRect(x:n(1),y:n(2),width:n(3),height:n(4)),cornerWidth:n(5),cornerHeight:n(5),transform:nil))
        case "fillRect":
            g.beginPath();g.addRect(CGRect(x:n(1),y:n(2),width:n(3),height:n(4)).standardized)
            fill(g,style)
        case "image":
            let image=cache[Int(n(1))]!
            g.saveGState()
            g.translateBy(x:n(2),y:n(3)+CGFloat(image.height));g.scaleBy(x:1,y:-1)
            g.draw(image,in:CGRect(x:0,y:0,width:image.width,height:image.height))
            g.restoreGState()
        case "text":label(g,op)
        default:preconditionFailure("Unrecognized drawing instruction")
        }
    }
    precondition(stack.isEmpty)
    g.restoreGState()
}
let frames=bitmap(1280,720)
let posters=CommandLine.arguments.count>1
let output=FileHandle.standardOutput
while let line=readLine(){
    try autoreleasepool {
        let frame=try JSONSerialization.jsonObject(with:Data(line.utf8)) as! [String:Any]
        for layer in frame["layers"] as! [[String:Any]] {
            let surface=bitmap(1680,960)
            draw(layer["ops"] as! [[Any]],surface)
            cache[layer["id"] as! Int]=surface.makeImage()!
        }
        draw(frame["ops"] as! [[Any]],frames)
        if posters {
            let index=frame["number"] as! Int
            let url=URL(fileURLWithPath:CommandLine.arguments[1]).appendingPathComponent("frame-\(index).jpg")
            let target=CGImageDestinationCreateWithURL(url as CFURL,UTType.jpeg.identifier as CFString,1,nil)!
            CGImageDestinationAddImage(target,frames.makeImage()!,[kCGImageDestinationLossyCompressionQuality:0.96] as CFDictionary)
            precondition(CGImageDestinationFinalize(target))
        }else{
            try output.write(contentsOf:Data(bytesNoCopy:frames.data!,count:1280*720*4,deallocator:.none))
        }
    }
}
