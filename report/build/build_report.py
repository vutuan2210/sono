# Dựng báo cáo PDF từ report/content/*.html (HTML + CSS -> Chromium -> PDF, khổ A4).
# Chạy:  python report/build/build_report.py      (cần app không chạy cũng được; không dùng mạng)
# Các bước: ghép nội dung -> render lần 1 để biết số trang của từng đề mục -> điền mục lục ->
# render lần 2 (kiểm số trang không đổi) -> thay trang bìa bằng bản không có đầu/chân trang -> gắn bookmark.
import base64, html, pathlib, re, sys
import pymupdf
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]          # de3/
REPORT = ROOT / 'report'
CONTENT = REPORT / 'content'
ASSETS = REPORT / 'assets'
OUT_PDF = REPORT / 'BaoCao_SoNoNhom_IT3150_VuMinhTuan.pdf'
TMP = REPORT / 'build'

def b64(p, mime): return f'data:{mime};base64,' + base64.b64encode(pathlib.Path(p).read_bytes()).decode()

# ---------- macro trong nội dung ----------
def macro_svg(m): return (ASSETS / 'diagrams' / f'{m.group(1)}.svg').read_text(encoding='utf-8')
def macro_code(m):
    path, a, b = m.group(1), int(m.group(2)), int(m.group(3))
    lines = (ROOT / path).read_text(encoding='utf-8').splitlines()[a - 1:b]
    return '<pre class="code"><code>' + html.escape('\n'.join(lines)) + '</code></pre>'
def expand(text):
    text = re.sub(r'\{\{svg:([a-z_]+)\}\}', macro_svg, text)
    text = re.sub(r'\{\{code:([^:}]+):(\d+)-(\d+)\}\}', macro_code, text)
    return text

def load_body():
    parts = sorted(CONTENT.glob('[0-9][0-9]-*.html'))
    return '\n'.join(expand(p.read_text(encoding='utf-8')) for p in parts)

def headings(body):
    out = []
    for m in re.finditer(r'<h([12]) id="([^"]+)"[^>]*>(.*?)</h\1>', body, re.S):
        out.append((int(m.group(1)), m.group(2), re.sub(r'<[^>]+>', '', re.sub(r'<span class="mk">.*?</span>', '', m.group(3))).strip()))
    return out

def toc_html(hs, pages):
    rows = []
    for lvl, hid, title in hs:
        n = pages.get(hid, '00')
        rows.append(f'<li class="l{lvl}"><a href="#{hid}"><span class="t">{html.escape(title)}</span><span class="d"></span><span class="n">{n}</span></a></li>')
    return '<ol class="toc">' + ''.join(rows) + '</ol>'

def page_html(cover, body_with_toc):
    css = (CONTENT / 'style.css').read_text(encoding='utf-8')
    fonts = ''
    for w in (400, 700, 800):
        for sub, rng in (('vietnamese', 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'),
                         ('latin-ext', 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'),
                         ('latin', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD')):
            fonts += f"@font-face{{font-family:'Noto Sans';font-weight:{w};src:url('../assets/fonts/noto-sans-{sub}-{w}-normal.woff2') format('woff2');unicode-range:{rng}}}\n"
    return f'<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Báo cáo Sổ nợ nhóm</title><style>{fonts}{css}</style></head><body>{cover}{body_with_toc}</body></html>'

def cover_html():
    return (CONTENT / 'cover.html').read_text(encoding='utf-8')

def header_footer():
    fdata = ''
    for w in (400, 700, 800):
        for sub, rng in (('vietnamese', 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'),
                         ('latin', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD')):
            fdata += f"@font-face{{font-family:'NS';font-weight:{w};src:url({b64(ASSETS / 'fonts' / f'noto-sans-{sub}-{w}-normal.woff2', 'font/woff2')}) format('woff2');unicode-range:{rng}}}"
    logo = b64(ASSETS / 'logo-footer.png', 'image/png')
    head = (f'<style>{fdata}*{{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}}html,body{{margin:0;padding:0}}'
            f'.h{{font-family:NS;width:100%;height:12mm;background:#003366;color:#fff;font-size:9pt;font-weight:800;display:flex;align-items:center;justify-content:space-between;padding:0 20mm}}'
            f'.r{{width:100%;height:1.1mm;background:#C02034;margin-top:1.6mm}}</style>'
            f'<div style="width:100%"><div class="h"><span>Báo cáo phân tích và thiết kế hệ thống</span><span style="font-weight:400">Sổ nợ nhóm  |  IT3150</span></div><div class="r"></div></div>')
    foot = (f'<style>{fdata}*{{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}}html,body{{margin:0;padding:0}}</style>'
            f'<div style="font-family:NS;width:100%;padding:0 20mm 0 20mm;display:flex;align-items:center;gap:5mm;height:14mm">'
            f'<img src="{logo}" style="height:8.4mm;width:auto"><div style="flex:1;height:0.5mm;background:#C02034"></div>'
            f'<span style="font-size:8pt;color:#111"><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>')
    return head, foot

def render(pw_page, html_path, pdf_path, with_hf):
    pw_page.goto(html_path.as_uri())
    pw_page.wait_for_function('document.fonts.status==="loaded"')
    pw_page.evaluate('document.fonts.ready')
    pw_page.wait_for_timeout(600)
    kw = dict(path=str(pdf_path), format='A4', print_background=True, prefer_css_page_size=False)
    if with_hf:
        head, foot = header_footer()
        kw.update(display_header_footer=True, header_template=head, footer_template=foot, margin=dict(top='24mm', bottom='18mm', left='20mm', right='20mm'))
    else:
        kw.update(margin=dict(top='0', bottom='0', left='0', right='0'))
    pw_page.pdf(**kw)

def norm(s): return re.sub(r'\s+', ' ', s).strip()

def find_pages(pdf_path, hs):
    doc = pymupdf.open(str(pdf_path))
    texts = [norm(doc[i].get_text()) for i in range(doc.page_count)]
    keys = [norm(t)[:38] for _, _, t in hs]
    toc_pages = [i for i, t in enumerate(texts) if i > 0 and sum(k in t for k in keys) >= 12]
    start = (max(toc_pages) + 1) if toc_pages else 1
    pages = {}; missing = []
    for lvl, hid, title in hs:
        key = norm(title)[:38]
        hit = next((i for i in range(start, doc.page_count) if key in texts[i]), None)
        if hit is None: missing.append(title)
        else: pages[hid] = hit + 1
    doc.close()
    return pages, missing, start

def main():
    body = load_body(); hs = headings(body)
    cover = cover_html()
    full = TMP / 'report.html'; coveronly = TMP / 'cover.html'
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        pages = {}
        for attempt in (1, 2, 3):
            toc = '<section class="toc-page"><h1 class="plain" id="muc-luc">Mục lục</h1>' + toc_html(hs, pages) + '</section>'
            full.write_text(page_html('<div class="cover-ph"></div>', toc + body), encoding='utf-8')
            tmp_pdf = TMP / f'full_{attempt}.pdf'
            render(pg, full, tmp_pdf, True)
            new_pages, missing, start = find_pages(tmp_pdf, hs)
            print(f'pass {attempt}: {pymupdf.open(str(tmp_pdf)).page_count} trang, thiếu đề mục: {missing}')
            if new_pages == pages: break
            pages = new_pages
        coveronly.write_text(page_html(cover, ''), encoding='utf-8')
        render(pg, coveronly, TMP / 'cover_only.pdf', False)
        b.close()
    # ghép: bìa (không đầu/chân trang) + trang 2.. của bản đầy đủ
    full_doc = pymupdf.open(str(tmp_pdf)); cov = pymupdf.open(str(TMP / 'cover_only.pdf'))
    assert cov.page_count == 1, f'bìa có {cov.page_count} trang'
    out = pymupdf.open(); out.insert_pdf(cov, from_page=0, to_page=0); out.insert_pdf(full_doc, from_page=1)
    toc = [[1, 'Mục lục', 2]] + [[lvl, t, pages[h]] for lvl, h, t in hs if h in pages]
    out.set_toc(toc)
    out.set_metadata({'title': 'Báo cáo phân tích và thiết kế hệ thống: Sổ nợ nhóm', 'author': 'Vũ Minh Tuấn', 'subject': 'IT3150, Đề tài 3'})
    out.save(str(OUT_PDF), garbage=3, deflate=True)
    print('đã lưu', OUT_PDF, out.page_count, 'trang')

if __name__ == '__main__':
    main()
