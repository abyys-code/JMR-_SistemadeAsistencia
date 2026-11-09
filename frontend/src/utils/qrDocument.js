import regularUrl from '../assets/fonts/Carlito-Regular.ttf?url';
import boldUrl from '../assets/fonts/Carlito-Bold.ttf?url';

let fonts;
async function loadFonts(){
  if(!fonts)fonts=Promise.all([regularUrl,boldUrl].map(async url=>{
    const response=await fetch(url);if(!response.ok)throw new Error('No se pudo cargar la fuente del PDF. Reintenta la descarga.');
    const bytes=new Uint8Array(await response.arrayBuffer());let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  })).catch(error=>{fonts=undefined;throw error;});
  return fonts;
}

// Preserve OOXML dimensions: twips / 20 = points; QR 1440000 EMU = 40 mm.
export async function buildQrDocument(students){
  const [{jsPDF},fontData]=await Promise.all([import('jspdf'),loadFonts()]);
  return composeQrPdf(students,jsPDF,fontData).output('blob');
}

export function composeQrPdf(students,jsPDF,fontData){
  if(!students.length)throw new Error('No hay códigos QR disponibles para descargar.');
  const pdf=new jsPDF({unit:'pt',format:[11906/20,16838/20],orientation:'portrait',compress:true});
  for(const [i,style]of ['normal','bold'].entries()){
    pdf.addFileToVFS(`Carlito-${style}.ttf`,fontData[i]);pdf.addFont(`Carlito-${style}.ttf`,'Carlito',style);
  }
  const clean=value=>String(value).normalize('NFC').replace(/[\x00-\x1f\x7f]/g,' ');
  function text(value,x,y,size=10,style='normal',width=160){
    pdf.setFont('Carlito',style);pdf.setFontSize(size);
    const normalized=clean(value);
    // The embedded font must encode every character: never silently omit names.
    const map=pdf.getFont().metadata.cmap?.unicode?.codeMap;
    if(map&&[...normalized].some(c=>c!==' '&&!map[c.codePointAt(0)]))throw new Error('Un nombre contiene caracteres no compatibles con la fuente del PDF.');
    const lines=pdf.splitTextToSize(normalized,width);
    pdf.text(lines,x,y,{align:'center',lineHeightFactor:1.15});return lines.length*size*1.15;
  }
  const ordered=[...students].sort((a,b)=>String(a.anio).localeCompare(String(b.anio),'es',{numeric:true})||String(a.nivel).localeCompare(String(b.nivel),'es')||String(a.grado).localeCompare(String(b.grado),'es',{numeric:true})||String(a.seccion).localeCompare(String(b.seccion),'es')||a.name.localeCompare(b.name,'es'));
  const pages=[];
  for(const item of ordered){const key=[item.anio,item.nivel,item.grado,item.seccion].join(' · ');let page=pages.at(-1);if(!page||page.key!==key||page.items.length===12){page={key,items:[]};pages.push(page);}page.items.push(item);}
  for(const [index,page]of pages.entries()){
    if(index)pdf.addPage();
    text(page.key,297.65,46,11,'bold',527);text('I. E. Juan María Rejas · 42036',297.65,63,11,'bold',527);
    let top=75;
    for(let start=0;start<page.items.length;start+=3){
      const row=page.items.slice(start,start+3);let height=155;
      // Measure wrapping before drawing so a long name cannot overlap the next row.
      pdf.setFont('Carlito','normal');pdf.setFontSize(10);
      for(const item of row){const nameHeight=pdf.splitTextToSize(clean(item.name),160).length*11.5;pdf.setFontSize(8);const keyHeight=pdf.splitTextToSize(clean(page.key),160).length*9.2;pdf.setFontSize(10);height=Math.max(height,113.386+nameHeight+keyHeight+18);}
      if(top+height>807.9)throw new Error('El contenido de una tarjeta excede el espacio de la página. No se descargó un PDF recortado.');
      for(const [col,item]of row.entries()){
        pdf.setFontSize(10);const nh=pdf.splitTextToSize(clean(item.name),160).length*11.5;pdf.setFontSize(8);const kh=pdf.splitTextToSize(clean(page.key),160).length*9.2;
        const center=34+col*175+87.5;const contentY=top+(height-(113.386+nh+kh+18))/2;
        pdf.addImage(item.png,'PNG',center-56.693,contentY,113.386,113.386,undefined,'NONE');
        const nameHeight=text(item.name,center,contentY+129.386,10);
        text(page.key,center,contentY+129.386+nameHeight+8,8);
      }
      pdf.setDrawColor(203,213,225);pdf.setLineWidth(.5);pdf.setLineDashPattern([2,2],0);
      for(const x of [209,384])pdf.line(x,top,x,top+height);
      if(start+3<page.items.length)pdf.line(34,top+height,559,top+height);
      top+=height;
    }
  }
  return pdf;
}
export function downloadDocument(blob){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='QR-estudiantes-activos.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
