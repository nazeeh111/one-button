import Cocoa

extension DesktopApp {
    func renderFixture() {
        // Only in --practice-only --render-fixture. Draw our own test
        // window in memory. No access requests or global hotkeys.
        guard safeOnly,QA else{return}
        DispatchQueue.main.asyncAfter(deadline:.now()+0.1){[weak self] in
            guard let self=self else{return}
            do {
                let out=URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("work/native/frames")
                try FileManager.default.createDirectory(at:out,withIntermediateDirectories:true)
                let view=self.setupWindow.contentView!
                func picture(_ name:String)throws{
                    view.layoutSubtreeIfNeeded()
                    let rep=view.bitmapImageRepForCachingDisplay(in:view.bounds)!
                    view.cacheDisplay(in:view.bounds,to:rep)
                    try rep.representation(using:.png,properties:[:])!.write(to:out.appendingPathComponent(name+".png"))
                }
                try picture("start")
                self.engine.select(0,direct:true)
                self.engine.clock.start(self.engine.shown.count,now:self.engine.time())
                self.present()
                try picture("desk")
                self.engine.beginPoint()
                self.present()
                try picture("grid")
                self.engine.home()
                self.engine.write()
                self.present()
                try picture("writer")
                print("Rendered four local practice frames.")
            }catch{print(error);exit(1)}
            NSApp.terminate(nil)
        }
    }
}
