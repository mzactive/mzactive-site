/* Local printable weekly PDF. No uploads, remote fonts or delivery requests. */
(function (root) {
  'use strict';
  const px = { w: 1190, h: 1684, pad: 94 };
  const encoder = new TextEncoder();
  function jpegPdf(images) {
    if (!images.length) throw Error('empty_pdf');
    const chunks = [], offsets = [0];
    let size = 0;
    const add = value => {
      const bytes = typeof value === 'string' ? encoder.encode(value) : value;
      chunks.push(bytes); size += bytes.byteLength;
    };
    function object(id, prefix, bytes, suffix = '') {
      offsets[id] = size;
      add(id + ' 0 obj\n' + prefix);
      if (bytes) add(bytes);
      add(suffix + '\nendobj\n');
    }
    add('%PDF-1.4\n'); add(Uint8Array.from([37,226,227,207,211,10]));
    const pages = images.map((_, i) => 3 + i * 3);
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map(id => id + ' 0 R').join(' ') + '] >>');
    images.forEach((bytes, i) => {
      const id = pages[i], draw = encoder.encode('q\n595 0 0 842 0 0 cm\n/Image Do\nQ\n');
      object(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Image ' + (id+2) + ' 0 R >> >> /Contents ' + (id+1) + ' 0 R >>');
      object(id+1, '<< /Length ' + draw.byteLength + ' >>\nstream\n', draw, 'endstream');
      object(id+2, '<< /Type /XObject /Subtype /Image /Width '+px.w+' /Height '+px.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.byteLength+' >>\nstream\n', bytes, '\nendstream');
    });
    const xref = size;
    add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
    offsets.slice(1).forEach(n => add(String(n).padStart(10,'0')+' 00000 n \n'));
    add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
    return new Blob(chunks, { type: 'application/pdf' });
  }
  function lines(ctx, value, width) {
    return String(value ?? '').split(/\r?\n/).flatMap(p => {
      if (!p) return [''];
      const result = []; let line = '';
      for (const token of p.match(/\S+\s*|\s+/gu) || []) {
        if (line && ctx.measureText(line + token).width > width) { result.push(line.trimEnd()); line = ''; }
        if (ctx.measureText(token).width <= width) { line += token; continue; }
        const chars = typeof Intl.Segmenter === 'function' ? Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(token), item=>item.segment) : Array.from(token);
        for (const char of chars) {
          if (line && ctx.measureText(line + char).width > width) { result.push(line); line = ''; }
          line += char;
        }
      }
      if (line || !result.length) result.push(line.trimEnd());
      return result;
    });
  }
  function makeFile(plan) {
    const rtl = plan.lang === 'ar', name = plan.filename || 'MZA-Training-Week.pdf';
    const canvas = document.createElement('canvas'); canvas.width=px.w; canvas.height=px.h;
    const ctx = canvas.getContext('2d', {alpha:false}); if (!ctx) throw Error('pdf_unavailable');
    const width = px.w - 2*px.pad, end = px.h - 110, images = [];
    let page = 0, y = 0;
    const useFont = (size, bold) => { ctx.font=(bold ? '700 ' : '400 ')+size+'px Arial, sans-serif'; ctx.direction=rtl?'rtl':'ltr'; ctx.textAlign=rtl?'right':'left'; ctx.textBaseline='top'; };
    const write = (str, top, color) => { ctx.fillStyle=color; ctx.fillText(str, rtl?px.w-px.pad:px.pad, top); };
    function finish() {
      useFont(23, false);
      write((rtl ? 'الصفحة ' : 'Page ') + page, px.h - 73, '#41605f');
      const encoded=canvas.toDataURL('image/jpeg', .88);
      if (!encoded.startsWith('data:image/jpeg;base64,')) throw Error('pdf_unavailable');
      images.push(Uint8Array.from(atob(encoded.split(',')[1]), c=>c.charCodeAt(0)));
      if (images.length>75) throw Error('pdf_too_large');
    }
    function start() {
      page++; y=72;
      ctx.fillStyle='#fff';ctx.fillRect(0,0,px.w,px.h);
      ctx.fillStyle='#103638';ctx.fillRect(0,0,px.w,19);
      useFont(32,true);write('MZActive',y,'#8a642e'); y+=50;
      useFont(48,true);write(plan.title,y,'#103638'); y+=70;
      for (const meta of plan.meta.filter(Boolean)) {
        useFont(26,false);
        const metaLines=lines(ctx,meta,width);
        for(const s of metaLines){write(s,y,'#325455');y+=34;}
      }
      y += 17; ctx.fillStyle='#c9a66b';ctx.fillRect(px.pad,y,width,3); y+=36;
    }
    function para(text,size,bold,color) {
      useFont(size,bold);
      const sections = lines(ctx,text,width), lineHeight=Math.ceil(size*1.42);
      for(const text of sections){
        if(y+lineHeight>end){finish();start();useFont(size,bold);}
        if(text)write(text,y,color);
        y += lineHeight;
      }
    }
    start();
    for(const section of plan.sections){
      if (y+120>end) { finish();start(); }
      para(section.heading,34,true,'#103638');
      for(const detail of section.details.filter(Boolean)) para(detail,28,false,'#122b30');
      y+=24;
    }
    finish();
    return new File([jpegPdf(images)], name, {type:'application/pdf'});
  }
  function download(file) {
    const url=URL.createObjectURL(file), a=document.createElement('a');
    a.href=url; a.download=file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url), 30000);
  }
  root.MZACoachWeekPdf=Object.freeze({makeFile,download,jpegPdf});
})(globalThis);
