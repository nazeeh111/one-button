// Contact timing is a proposal channel. This module has no DOM, OS or
// network interfaces. The caller owns display, fresh target checks and review.
export function checkBook(book){
  if(!book || book.version!==1 || book.spacing!==440 || book.tolerance!==160 ||
    book.lead!==1200 || book.tail!==2400 || !Array.isArray(book.codes) || book.codes.length!==64)return false
  for(let i=0;i<64;i++){
    const row=book.codes[i], p=i%8,q=i>>3
    if(!Array.isArray(row) || row.length!==8 || row[0]!==p || row[1]!==7-p || row[2]!==q || row[3]!==7-q ||
       !Array.from(row).every(x=>Number.isInteger(x) && x>=0 && x<8))return false
  }
  return true
}

// At any fixed slope, compatible intercept intervals must overlap.
// Intersect all the exact rational slope constraints by cross multiplication.
export function possible(offsets,error,skip=-1){
  let low=-1e9,ld=1,high=1e9,hd=1
  for(let i=0;i<offsets.length;i++)if(i!==skip){
    for(let j=i+1;j<offsets.length;j++)if(j!==skip){
      const d=offsets[j]-offsets[i],den=j-i
      const u=d+2*error,v=d-2*error
      if(v*ld>low*den){low=v;ld=den}
      if(u*hd<high*den){high=u;hd=den}
      if(low*hd>high*ld)return false
    }
  }
  return true
}
export function compatibleTimes(offsets,error,protectedMode) {
  if(possible(offsets,error))return true
  if(protectedMode){
    for(let i=0;i<offsets.length;i++)if(possible(offsets,error,i))return true
  }
  return false
}

export class Contact {
  constructor(book,count,{protect=true,scale=1}={}){
    if(!checkBook(book) || !Number.isInteger(count) || count<2 || count>64 ||
       ![1,2,3].includes(scale) || typeof protect!=='boolean')throw Error('Invalid ring configuration')
    this.codes=book.codes.slice(0,count).map(row=>row.map(slot=>(book.lead+slot*book.spacing)*scale))
    this.error=book.tolerance*scale
    this.limit=(book.lead+7*book.spacing+book.tail)*scale
    this.scale=scale
    this.protect=protect
    this.budget=protect?8:4
    this.taps=[]
    this.left=this.codes.map((_,i)=>i)
    this.done=false
  }
  press(ms){
    if(this.done)throw Error('A new selection is required')
    if(!Number.isSafeInteger(ms) || ms<0 || ms>this.limit){
      this.done=true
      return {kind:'interrupted'}
    }
    this.taps.push(ms)
    return this.decide()
  }
  reconsider(excluding=null){
    if(!this.done||this.protect||!this.taps.length||this.taps.length>4)throw Error('No quick attempt to reconsider')
    this.protect=true
    this.budget=8
    this.done=false
    this.left=this.codes.map((_,i)=>i).filter(i=>i!==excluding)
    return this.decide()
  }
  decide(){
    if(this.taps.length>=3){
      this.left=this.left.filter(i=>compatibleTimes(this.taps.map((t,j)=>t-this.codes[i][j]),this.error,this.protect))
    }
    if(this.left.length===1){
      this.done=true
      return {kind:'review',index:this.left[0]}
    }
    if(this.left.length===0 || this.taps.length===this.budget){
      this.done=true
      return {kind:'none'}
    }
    return {kind:'more',count:this.left.length}
  }
}
