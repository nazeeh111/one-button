// A non-interactive, offscreen renderer for the deterministic switch score.
import Foundation
import ImageIO
import CoreGraphics
import CoreText
import UniformTypeIdentifiers

struct Scene:Decodable {
    let start:Int,end:Int
    let kind:String,title:String,detail:String
    let round:Int?
    let due:[Int]?
    let mark:Int?
    let press:Int?
}
struct Film:Decodable {
    let title:String
    let fps:Int,frames:Int
    let anchors:[[Double]]
    let timeline:[Scene]
}
struct Plan:Decodable {let score:Film}
let input=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))
let film=try JSONDecoder().decode(Plan.self,from:input).score
let ops=try JSONSerialization.jsonObject(with:input) as! [String:Any]
let width=1280,height=720,picture=512
let space=CGColorSpace(name:CGColorSpace.sRGB)!
func bitmap(_ h:Int)->CGContext {
    let ctx=CGContext(data:nil,width:width,height:h,bitsPerComponent:8,bytesPerRow:width*4,space:space,
                      bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue|CGBitmapInfo.byteOrder32Big.rawValue)!
    ctx.translateBy(x:0,y:CGFloat(h));ctx.scaleBy(x:1,y:-1)
    return ctx
}
var palette=[String:CGColor]()
func rgb(_ text:String)->CGColor {
    if let c=palette[text]{return c}
    if text=="rgba(255,173,91,0)" {return rgb("#ffad5b00")}
    let digits=String(text.dropFirst())
    precondition((digits.count==6 || digits.count==8) && text.hasPrefix("#"),"Unexpected color")
    let value=UInt32(digits+(digits.count==6 ? "ff":""),radix:16)!
    let components=[24,16,8,0].map{CGFloat((value >> $0)&255)/255}
    let c=CGColor(colorSpace:space,components:components)!
    palette[text]=c
    return c
}
func numeric(_ v:Any)->CGFloat {CGFloat((v as! NSNumber).doubleValue)}
func fillPath(_ ctx:CGContext,_ style:Any){
    if let color=style as? String {
        ctx.setFillColor(rgb(color))
        ctx.fillPath()
        return
    }
    let g=style as! [String:Any]
    let colors=g["colors"] as! [[Any]]
    let stops=colors.map{numeric($0[0])}
    let shades=colors.map{rgb($0[1] as! String)}
    let gradient=CGGradient(colorsSpace:space,colors:shades as CFArray,locations:stops)!
    let p=(g["args"] as! [NSNumber]).map{CGFloat($0.doubleValue)}
    ctx.saveGState();ctx.clip()
    if g["kind"] as? String=="linear" {
        ctx.drawLinearGradient(gradient,start:CGPoint(x:p[0],y:p[1]),end:CGPoint(x:p[2],y:p[3]),
                               options:[.drawsBeforeStartLocation,.drawsAfterEndLocation])
    }else{
        ctx.drawRadialGradient(gradient,startCenter:CGPoint(x:p[0],y:p[1]),startRadius:p[2],
                               endCenter:CGPoint(x:p[3],y:p[4]),endRadius:p[5],options:[])
    }
    ctx.restoreGState()
}
func backdrop(_ key:String)->CGImage {
    let ctx=bitmap(picture)
    var style:Any="#000000"
    for op in ops[key] as! [[Any]] {
        func n(_ i:Int)->CGFloat {numeric(op[i])}
        func p(_ i:Int)->CGPoint {CGPoint(x:n(i),y:n(i+1))}
        switch op[0] as! String {
        case "save":ctx.saveGState()
        case "restore":ctx.restoreGState()
        case "translate":ctx.translateBy(x:n(1),y:n(2))
        case "scale":ctx.scaleBy(x:n(1),y:n(2))
        case "lineWidth":ctx.setLineWidth(n(1))
        case "globalAlpha":ctx.setAlpha(n(1))
        case "fillStyle":style=op[1]
        case "strokeStyle":ctx.setStrokeColor(rgb(op[1] as! String))
        case "beginPath":ctx.beginPath()
        case "moveTo":ctx.move(to:p(1))
        case "lineTo":ctx.addLine(to:p(1))
        case "quadraticCurveTo":ctx.addQuadCurve(to:p(3),control:p(1))
        case "bezierCurveTo":ctx.addCurve(to:p(5),control1:p(1),control2:p(3))
        case "closePath":ctx.closePath()
        case "arc":
            precondition(n(4)==0 && abs(n(5)-2*CGFloat.pi)<0.000001)
            ctx.addEllipse(in:CGRect(x:n(1)-n(3),y:n(2)-n(3),width:2*n(3),height:2*n(3)))
        case "fill":fillPath(ctx,style)
        case "stroke":ctx.strokePath()
        case "fillRect":
            ctx.beginPath()
            ctx.addRect(CGRect(x:n(1),y:n(2),width:n(3),height:n(4)).standardized)
            fillPath(ctx,style)
        default:fatalError("Unrecognized drawing operation")
        }
    }
    return ctx.makeImage()!
}
func export(_ image:CGImage,_ folder:String,_ name:String){
    let url=URL(fileURLWithPath:folder).appendingPathComponent(name+".jpg")
    let destination=CGImageDestinationCreateWithURL(url as CFURL,UTType.jpeg.identifier as CFString,1,nil)!
    CGImageDestinationAddImage(destination,image,[kCGImageDestinationLossyCompressionQuality:0.96] as CFDictionary)
    precondition(CGImageDestinationFinalize(destination))
}
let dark=backdrop("dark"),lit=backdrop("lit"),arrival=backdrop("arrival")
let ctx=bitmap(height)
let gold="#ffbf72",white="#fffaf2",ink="#0b0c0f",grey="#c9cbd1"
func place(_ image:CGImage,alpha:CGFloat=1){
    ctx.saveGState()
    ctx.setAlpha(alpha)
    ctx.translateBy(x:0,y:CGFloat(picture));ctx.scaleBy(x:1,y:-1)
    ctx.draw(image,in:CGRect(x:0,y:0,width:width,height:picture))
    ctx.restoreGState()
}
func circle(_ x:CGFloat,_ y:CGFloat,_ r:CGFloat,_ color:String,_ line:CGFloat=0){
    let box=CGRect(x:x-r,y:y-r,width:r*2,height:r*2)
    if line>0 {ctx.setStrokeColor(rgb(color));ctx.setLineWidth(line);ctx.strokeEllipse(in:box)}
    else{ctx.setFillColor(rgb(color));ctx.fillEllipse(in:box)}
}
func card(_ x:CGFloat,_ y:CGFloat,_ w:CGFloat,_ h:CGFloat,_ radius:CGFloat,_ color:String){
    ctx.addPath(CGPath(roundedRect:CGRect(x:x,y:y,width:w,height:h),cornerWidth:radius,cornerHeight:radius,transform:nil))
    ctx.setFillColor(rgb(color));ctx.fillPath()
}
func type(_ text:String,_ size:CGFloat,_ x:CGFloat,_ baseline:CGFloat,_ color:String,_ bold:Bool=false,_ maxWidth:CGFloat=1192){
    let font=CTFontCreateWithName((bold ? "HelveticaNeue-Bold":"HelveticaNeue") as CFString,size,nil)
    let attrs:[NSAttributedString.Key:Any]=[
        NSAttributedString.Key(kCTFontAttributeName as String):font,
        NSAttributedString.Key(kCTForegroundColorAttributeName as String):rgb(color)
    ]
    let line=CTLineCreateWithAttributedString(NSAttributedString(string:text,attributes:attrs))
    let w=CGFloat(CTLineGetTypographicBounds(line,nil,nil,nil))
    let factor=min(1,maxWidth/max(1,w))
    ctx.saveGState()
    ctx.translateBy(x:x,y:baseline)
    ctx.scaleBy(x:factor,y:-factor)
    ctx.textMatrix = .identity
    ctx.textPosition = .zero
    CTLineDraw(line,ctx)
    ctx.restoreGState()
}
func signal(_ index:Int,_ ratio:CGFloat,_ contact:Bool,_ large:Bool=false){
    let center=film.anchors[index]
    let x=CGFloat(center[0])*CGFloat(width),y=CGFloat(center[1])*CGFloat(picture)
    let radius:CGFloat=large ? 34:12+18*ratio
    for (r,color,weight) in [(CGFloat(12),ink,CGFloat(7)),(12,white,3),(radius,ink,8),(radius,gold,4)] {
        circle(x,y,r,color,weight)
    }
    if contact {circle(x,y,9,gold)}
}
// The water moves slowly throughout. When the lamp is confirmed, an
// articulated whale follows the beam. Draw the body and joints anew, at
// absolute time, so the switch script and the illustration cannot drift.
func water(_ time:CGFloat){
    ctx.saveGState()
    ctx.setLineCap(.round)
    for i in 0..<144 {
        let phase=time*(0.65+CGFloat(i%9)*0.1)+CGFloat(i)
        let y=CGFloat(353+i*37%148)
        let x=CGFloat(372+i*181%651)+sin(phase)*10
        let amplitude=max(0,sin(phase*1.3))
        ctx.setAlpha(amplitude*0.30)
        ctx.setStrokeColor(rgb(i%4==0 ? gold:"#9cc2e5"))
        ctx.setLineWidth(i%3==0 ? 1.25:0.8)
        ctx.beginPath();ctx.move(to:CGPoint(x:x,y:y))
        ctx.addLine(to:CGPoint(x:x+3+amplitude*CGFloat(5+i%14),y:y))
        ctx.strokePath()
    }
    ctx.restoreGState()
}
func visitor(_ elapsed:Int) {
    guard elapsed>140 else{return}
    let t=CGFloat(elapsed-140)/1000
    let arrival=min(1,t/6.4)
    let progress=1-pow(1-arrival,3)
    let x=1430-795*progress-11*t
    let y=118+54*progress+16*sin(t*1.75)
    let beat=sin(t*2.7),tail=cos(t*2.7)
    func pt(_ a:CGFloat,_ b:CGFloat)->CGPoint {CGPoint(x:a,y:b)}
    ctx.saveGState()
    ctx.translateBy(x:x,y:y);ctx.rotate(by:0.065*cos(t*1.75))
    let scale=0.72+progress*0.61
    ctx.scaleBy(x:scale,y:scale)
    let blue=rgb("#0b1a31")
    let end:CGFloat = -14+tail*12
    ctx.setFillColor(blue)
    ctx.beginPath()
    ctx.move(to:pt(-85,-5))
    ctx.addCurve(to:pt(76,end-3),control1:pt(-66,-58),control2:pt(19,-12+beat*7))
    ctx.addLine(to:pt(77,end+3))
    ctx.addCurve(to:pt(-64,20),control1:pt(40,-4+tail*5),control2:pt(4,41))
    ctx.addCurve(to:pt(-85,-5),control1:pt(-85,14),control2:pt(-92,6))
    ctx.closePath();ctx.fillPath()
    ctx.saveGState();ctx.translateBy(x:75,y:end);ctx.rotate(by:beat*0.30)
    ctx.beginPath();ctx.move(to:pt(-4,1))
    ctx.addCurve(to:pt(40,-23),control1:pt(4,-12),control2:pt(20,-28))
    ctx.addCurve(to:pt(10,0),control1:pt(29,-18),control2:pt(29,-4))
    ctx.addCurve(to:pt(40,27),control1:pt(30,5),control2:pt(35,13))
    ctx.addCurve(to:pt(-4,1),control1:pt(23,27),control2:pt(8,8))
    ctx.fillPath();ctx.restoreGState()
    ctx.saveGState();ctx.translateBy(x:-8,y:10);ctx.rotate(by:tail*0.20)
    ctx.beginPath();ctx.move(to:pt(-8,0));ctx.addQuadCurve(to:pt(47,27),control:pt(18,32))
    ctx.addQuadCurve(to:pt(13,-3),control:pt(36,18));ctx.fillPath();ctx.restoreGState()
    circle(-54,-1,2.5,white)
    ctx.beginPath();ctx.move(to:pt(-81,8));ctx.addQuadCurve(to:pt(-41,10),control:pt(-62,17))
    ctx.setStrokeColor(rgb(gold));ctx.setLineWidth(1.6);ctx.strokePath()
    for i in 0..<17 {
        let release=4.55+CGFloat(i)*0.041
        let age=t-release
        if age>0 && age<1.55 {
            let drift=CGFloat(i*17%51-25)
            let height=CGFloat(88+i*43%82)
            ctx.setAlpha(min(1,(1.55-age)*2.4))
            circle(-42+age*drift,-30-height*age+112*age*age,CGFloat(2+i%4)/2,white)
        }
    }
    ctx.restoreGState()
}
func draw(_ time:Int,cover:Bool=false){
    let scene=film.timeline.first{$0.start<=time && time<$0.end}!
    let elapsed=time-scene.start
    ctx.setFillColor(rgb(ink))
    ctx.fill(CGRect(x:0,y:0,width:width,height:height))
    if scene.kind=="arrival"||scene.kind=="end" {
        place(lit)
        visitor(time-film.timeline.first{$0.kind=="arrival"}!.start)
    }else{
        place(dark)
    }
    if cover {
        signal(1,0.85,false,true)
        type("The Wrong Light",64,44,602,white,true)
        type("A switch, an early press and a second chance.",29,46,664,grey)
        type("One Button",32,1015,604,gold,true)
        return
    }
    water(CGFloat(time)/1000)
    if let due=scene.due{
        for (index,mark) in due.enumerated() where mark>=0 {
            let remaining=mark-elapsed
            signal(index,min(1,max(0,CGFloat(remaining)/1200)),remaining<=0)
        }
    }else if let index=scene.mark{
        signal(index,1,false,true)
    }
    let last=film.timeline.last{($0.press != nil) && $0.end<=time}
    let pulse=last.map{time-$0.end<510} ?? false
    card(38,32,214,44,22,"#05080fdb")
    circle(63,54,10,white,2.2)
    circle(63,54,4.8,pulse ? gold:white)
    type("Simulated input",20,84,61,white,true)
    if let round=scene.round {
        card(1016,32,220,44,22,"#05080fdb")
        type("Switch press \(round)",20,1044,61,white,true)
    }
    type(scene.title,45,44,591,white,true,905)
    type(scene.detail,27,46,651,grey,false,952)
    if scene.kind=="end"{
        type("Open source",25,1038,601,gold,true)
    }else{
        let y:CGFloat=pulse ? 606:596
        circle(1137,612,55,"#494745")
        circle(1137,y,55,pulse ? gold:"#f5f4ef")
        circle(1137,y,31,ink,3)
        circle(1137,y,7,ink)
        type(pulse ? "Pressed":"Switch",18,1105,699,pulse ? gold:grey,true)
    }
    let part=CGFloat(time)/CGFloat(film.timeline.last!.end)
    ctx.setFillColor(rgb(gold));ctx.fill(CGRect(x:0,y:716,width:1280*part,height:4))
}
if CommandLine.arguments[2]=="--posters" {
    let dir=CommandLine.arguments[3]
    draw(1000,cover:true)
    export(ctx.makeImage()!,dir,"cover")
    for (name,time) in [("rings",8500),("wrong",12900),("repair",21500),("end",35800)] {
        draw(time)
        export(ctx.makeImage()!,dir,name)
    }
}else{
    let count=ctx.bytesPerRow*height
    guard let bytes=ctx.data else {fatalError("No framebuffer")}
    let data=Data(bytesNoCopy:bytes,count:count,deallocator:.none)
    for frame in 0..<film.frames{
        try autoreleasepool {
            draw(frame*1000/film.fps)
            try FileHandle.standardOutput.write(contentsOf:data)
        }
    }
}
