# Chụp ảnh giao diện cho báo cáo. Chỉ đọc và điền form, KHÔNG lưu dữ liệu nào (không bấm xác nhận cuối).
import json, sys
from playwright.sync_api import sync_playwright
B='http://localhost:3000'; OUT='../assets/shots/'
PW='Matkhau12345'
def login(pg,email):
    pg.goto(B+'/login'); pg.wait_for_timeout(2500)
    pg.get_by_label('Email').fill(email); pg.get_by_label('Mật khẩu').fill(PW)
    pg.get_by_role('button',name='Đăng nhập').click(); pg.wait_for_url(B+'/'); pg.wait_for_selector('.book'); pg.wait_for_timeout(700)
def snap(pg,path,full=False):
    pg.add_style_tag(content='nextjs-portal{display:none!important}'); pg.wait_for_timeout(150); pg.screenshot(path=path,full_page=full)
def api(pg,path): return pg.evaluate("async p=>await (await fetch(p)).json()",path)
with sync_playwright() as p:
    b=p.chromium.launch()
    M=dict(viewport={'width':390,'height':844},device_scale_factor=2)
    D=dict(viewport={'width':1280,'height':800},device_scale_factor=1.5)
    errs=[]
    # --- chưa đăng nhập
    c=b.new_context(**M); pg=c.new_page(); pg.goto(B+'/login'); pg.wait_for_timeout(2500); snap(pg,OUT+'m_login.png'); 
    pg.goto(B+'/register'); pg.wait_for_timeout(2000); snap(pg,OUT+'m_register.png'); c.close()
    # --- An, mobile
    c=b.new_context(**M); pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    login(pg,'an@demo.vn')
    snap(pg,OUT+'m_home.png',True)
    groups=api(pg,'/api/groups'); groups=groups if isinstance(groups,list) else groups.get('items') or groups.get('data')
    g302=[g for g in groups if g['name']=='Phòng 302'][0]['id']; gid=g302
    pg.goto(f'{B}/groups/{gid}?tab=so-no'); pg.wait_for_timeout(1500); snap(pg,OUT+'m_group_sono.png')
    pg.goto(f'{B}/groups/{gid}?tab=bill'); pg.wait_for_timeout(1500); snap(pg,OUT+'m_group_bill.png',True)
    bills=api(pg,f'/api/groups/{gid}/bills?pageSize=5'); bid=bills['items'][0]['id']
    pg.goto(f'{B}/bills/{bid}'); pg.wait_for_timeout(1500); snap(pg,OUT+'m_bill_detail.png',True)
    pg.goto(f'{B}/groups/{gid}/bills/new'); pg.wait_for_timeout(1500); snap(pg,OUT+'m_bill_new.png',True)
    pg.goto(f'{B}/groups/{gid}/payments'); pg.wait_for_timeout(1500); snap(pg,OUT+'m_payments.png',True)
    pg.goto(f'{B}/groups/{gid}/stats'); pg.wait_for_timeout(2500); snap(pg,OUT+'m_stats.png',True)
    c.close()
    # --- An, desktop
    c=b.new_context(**D); pg=c.new_page(); login(pg,'an@demo.vn')
    snap(pg,OUT+'d_home.png',True)
    pg.goto(f'{B}/groups/{gid}'); pg.wait_for_timeout(1800); snap(pg,OUT+'d_group.png',True)
    pg.goto(f'{B}/groups/{gid}/stats'); pg.wait_for_timeout(2500); snap(pg,OUT+'d_stats.png',True)
    c.close()
    # --- Bình: trả dư -> màn hình xác nhận (không bấm xác nhận)
    c=b.new_context(**M); pg=c.new_page(); login(pg,'binh@demo.vn')
    mem=api(pg,f'/api/groups/{gid}/members'); mem=mem if isinstance(mem,list) else mem.get('items') or mem.get('data')
    an=[m for m in mem if m['name'].startswith('An') or m.get('name')=='An'][0]['userId']
    pg.goto(f'{B}/groups/{gid}/payments/new?to={an}&amount=50000'); pg.wait_for_timeout(2000)
    snap(pg,OUT+'m_payment_form.png',True)
    pg.get_by_role('button',name='Ghi nhận',exact=True).click(); pg.wait_for_timeout(1500)
    snap(pg,OUT+'m_payment_overpay.png',True)
    c.close()
    # --- Dũng mở nhóm Đà Lạt (không phải thành viên) -> 404
    c=b.new_context(**M); pg=c.new_page(); login(pg,'an@demo.vn')
    dl=[g for g in (groups) if g['name']=='Đà Lạt'][0]['id']; c.close()
    c=b.new_context(**M); pg=c.new_page(); login(pg,'dung@demo.vn')
    pg.goto(f'{B}/groups/{dl}'); pg.wait_for_timeout(2000); snap(pg,OUT+'m_404.png')
    c.close(); b.close()
    print('errors',errs[:3])
