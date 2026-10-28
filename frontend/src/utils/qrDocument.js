// Minimal OOXML package: editable A4 document, embedded PNGs, no remote resources.
const encode=new TextEncoder();
const xml=value=>String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let n=0;n<8;n++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
export function zipFiles(files){
  const parts=[],directory=[];let offset=0,size=0;
  for(const [path,content]of files){const name=encode.encode(path),data=typeof content==='string'?encode.encode(content):content,crc=crc32(data);
    const header=new Uint8Array(30+name.length),h=new DataView(header.buffer);h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);header.set(name,30);
    const entry=new Uint8Array(46+name.length),e=new DataView(entry.buffer);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint32(16,crc,true);e.setUint32(20,data.length,true);e.setUint32(24,data.length,true);e.setUint16(28,name.length,true);e.setUint32(42,offset,true);entry.set(name,46);
    parts.push(header,data);directory.push(entry);offset+=header.length+data.length;size+=entry.length;
  }
  const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
  return new Blob([...parts,...directory,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
export function buildQrDocument(students){
  if(!students.length)throw new Error('No hay códigos QR disponibles para descargar.');
  const files=[],relations=[];let body='',serial=0;
  const ordered=[...students].sort((a,b)=>String(a.nivel).localeCompare(String(b.nivel),'es')||String(a.grado).localeCompare(String(b.grado),'es',{numeric:true})||String(a.seccion).localeCompare(String(b.seccion),'es')||a.name.localeCompare(b.name,'es'));
  const pages=[];for(const item of ordered){const key=[item.anio,item.nivel,item.grado,item.seccion].join(' · ');let page=pages.at(-1);if(!page||page.key!==key||page.items.length===12){page={key,items:[]};pages.push(page);}page.items.push(item);}
  for(const [pageIndex,page] of pages.entries()){
    if(pageIndex)body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    body+=`<w:p><w:pPr><w:jc w:val="center"/><w:keepNext/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>${xml(page.key)}</w:t></w:r></w:p>`;
    body+='<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="22"/></w:rPr><w:t>I. E. Juan María Rejas · 42036</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="10500" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:insideH w:val="dashed" w:sz="4" w:color="CBD5E1"/><w:insideV w:val="dashed" w:sz="4" w:color="CBD5E1"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="3500"/><w:gridCol w:w="3500"/><w:gridCol w:w="3500"/></w:tblGrid>';
    const group=page.items;
    for(let row=0;row<group.length;row+=3){body+='<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="3100" w:hRule="atLeast"/></w:trPr>';
      for(let col=0;col<3;col++){
        const item=group[row+col],index=++serial;
        body+='<w:tc><w:tcPr><w:tcW w:w="3500" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>';
        if(item){files.push([`word/media/qr${index}.png`,item.png]);relations.push(`<Relationship Id="qr${index}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/qr${index}.png"/>`);
          body+=`<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="60"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="1440000" cy="1440000"/><wp:docPr id="${index}" name="QR ${index}" descr="${xml(item.name)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${index}" name="QR ${index}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="qr${index}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1440000" cy="1440000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p><w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="120"/></w:pPr><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>${xml(item.name)}</w:t></w:r></w:p><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>${xml(page.key)}</w:t></w:r></w:p>`;
        }else body+='<w:p/>';
        body+='</w:tc>';
      }body+='</w:tr>';
    }body+='</w:tbl><w:p><w:pPr><w:spacing w:after="0"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>';
  }
  files.push(['word/document.xml',`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="680" w:bottom="680" w:left="680" w:right="680"/></w:sectPr></w:body></w:document>`]);
  files.push(['word/_rels/document.xml.rels',`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relations.join('')}</Relationships>`]);
  files.push(['_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="document" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>']);
  files.push(['[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>']);
  return zipFiles(files);
}
export function downloadDocument(blob){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='QR-estudiantes-activos.docx';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
