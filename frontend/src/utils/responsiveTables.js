export function installResponsiveTables(root){
  function adapt(){
    root.querySelectorAll('table').forEach(table=>{
      const headers=[...table.querySelectorAll('thead th')];
      // Calendar matrices keep their two-dimensional meaning and contained scrolling.
      if(!headers.length||headers.length>8||headers.some(h=>h.colSpan>1||h.rowSpan>1))return;
      table.classList.add('mobile-table');
      table.querySelectorAll('tbody tr').forEach(row=>[...row.cells].forEach((cell,i)=>{cell.dataset.label=headers[i]?.textContent.trim()||'';}));
    });
  }
  const observer=new MutationObserver(adapt);observer.observe(root,{childList:true,subtree:true});adapt();
  return ()=>observer.disconnect();
}
