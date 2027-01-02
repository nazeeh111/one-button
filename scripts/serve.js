import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const types={'.webmanifest':'application/manifest+json','.html':'text/html','.svg':'image/svg+xml','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.mp4':'video/mp4','.vtt':'text/vtt'}
const port=Number(process.env.PORT||4186)
const server=http.createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname
  const name=path==='/'?'index.html':path.slice(1)
  if(!/^[\w.-]+$/.test(name)||!types[extname(name)]){res.writeHead(404);res.end();return}
  try{
    const bytes=await readFile('docs/'+name)
    res.writeHead(200,{'content-type':types[extname(name)],'cache-control':'no-store','content-length':bytes.length})
    res.end(bytes)
  }catch{res.writeHead(404);res.end()}
})
server.listen(port,'127.0.0.1',()=>console.log('Studio at http://127.0.0.1:'+port+'/'))
