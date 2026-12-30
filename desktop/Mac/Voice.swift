import AVFoundation

// A voice request has its own approval. Optional label speech uses a
// separate synthesizer. Handle a late callback only for its own utterance.
@MainActor final class MessageVoice:NSObject,AVSpeechSynthesizerDelegate {
    private let speaker=AVSpeechSynthesizer()
    private var current:AVSpeechUtterance?
    private var finish:((Bool)->Void)?
    override init(){super.init();speaker.delegate=self}
    private var voice:AVSpeechSynthesisVoice? {
        let installed=AVSpeechSynthesisVoice.speechVoices().filter{$0.quality == .default}
        let language=Locale.preferredLanguages.first ?? "en"
        return installed.first(where:{$0.language==language}) ??
          installed.first(where:{$0.language.hasPrefix(String(language.prefix(2)))}) ??
          installed.first(where:{$0.language.hasPrefix("en")})
    }
    var available:Bool{voice != nil}
    func say(_ text:String,_ done:@escaping(Bool)->Void){
        guard current==nil,let choice=voice else{done(false);return}
        let request=AVSpeechUtterance(string:text)
        request.voice=choice
        request.rate=AVSpeechUtteranceDefaultSpeechRate
        current=request
        finish=done
        speaker.speak(request)
    }
    func stop(){
        current=nil;finish=nil
        speaker.stopSpeaking(at:.immediate)
    }
    nonisolated private func reply(_ utterance:AVSpeechUtterance,completed:Bool){
        let id=ObjectIdentifier(utterance)
        DispatchQueue.main.async { [weak self] in
            guard let self=self,let current=self.current,ObjectIdentifier(current)==id else{return}
            let callback=self.finish
            self.finish=nil;self.current=nil
            callback?(completed)
        }
    }
    nonisolated func speechSynthesizer(_ synthesizer:AVSpeechSynthesizer,didFinish utterance:AVSpeechUtterance){reply(utterance,completed:true)}
    nonisolated func speechSynthesizer(_ synthesizer:AVSpeechSynthesizer,didCancel utterance:AVSpeechUtterance){reply(utterance,completed:false)}
}
