# Sinh tay ba sơ đồ (use case, kiến trúc, ERD) bằng SVG để kiểm soát bố cục trên khổ A4.
import pathlib, html
OUT=pathlib.Path(__file__).resolve().parent.parent/'assets'/'diagrams'
NAVY='#003366'; RED='#C8102E'; INK='#111111'; PALE='#EAF0F7'; PINK='#FDECEF'; GREY='#5A6B7D'
e=html.escape
def svg(w,h,body): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" style="font-family:\'Noto Sans\',sans-serif;width:100%;height:auto">{DEFS}{body}</svg>'
DEFS=f'<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{NAVY}"/></marker></defs>'
def rect(x,y,w,h,fill='#fff',stroke=NAVY,sw=1.5,rx=6,dash=None): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"'+(f' stroke-dasharray="{dash}"' if dash else '')+'/>'
def text(x,y,s,size=13,weight=400,fill=INK,anchor='middle',extra=''): return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" {extra}>{e(s)}</text>'
def lines(x,y,ls,size=13,weight=400,fill=INK,anchor='middle'):
    lh=size*1.3; y0=y-(len(ls)-1)*lh/2
    return ''.join(text(x,y0+i*lh+size*0.35,l,size,weight,fill,anchor) for i,l in enumerate(ls))
def poly(pts,stroke=NAVY,sw=1.5,dash=None,arrow=False): return f'<polyline points="{" ".join(f"{a},{b}" for a,b in pts)}" fill="none" stroke="{stroke}" stroke-width="{sw}"'+(f' stroke-dasharray="{dash}"' if dash else '')+(' marker-end="url(#ar)"' if arrow else '')+'/>'
def ell(cx,cy,rx,ry,ls,fill=PALE,size=12.5): return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{NAVY}" stroke-width="1.3"/>'+lines(cx,cy,ls,size)
def actor(cx,cy,label):
    s=f'<circle cx="{cx}" cy="{cy-28}" r="9" fill="#fff" stroke="{NAVY}" stroke-width="2"/>'
    for a in [(cx,cy-19,cx,cy+8),(cx-16,cy-8,cx+16,cy-8),(cx,cy+8,cx-13,cy+28),(cx,cy+8,cx+13,cy+28)]: s+=poly([(a[0],a[1]),(a[2],a[3])],sw=2)
    return s+text(cx,cy+46,label,12.5,700,NAVY)

def usecase():
    b=[rect(128,10,906,890,'#FAFBFD',NAVY,1.5,8),text(581,34,'Hệ thống Sổ nợ nhóm',15,800,NAVY)]
    def pkg(x,y,w,title,items,step=48):
        hh=44+len(items)*step; b.append(rect(x,y,w,hh,'#fff',GREY,1.2,6,'5 3')); b.append(text(x+w/2,y+22,title,12.5,700,RED)); ys=[]
        for i,it in enumerate(items):
            uc=isinstance(it,tuple); ls=it[0] if uc else it; cy=y+58+i*step; ys.append(cy)
            b.append(ell(x+w/2,cy,w/2-30,19,ls,PINK if uc else PALE))
        return y,y+hh,ys
    A1=pkg(150,56,280,'Tài khoản',[['Đăng ký'],['Đăng nhập, đăng xuất'],['Cập nhật hồ sơ, đổi mật khẩu']])
    A2=pkg(150,270,280,'Nhóm của tôi',[(['UC1. Tạo nhóm'],),['Vào nhóm bằng link hoặc mã mời'],['Xem trang chủ: nhóm, nợ nổi bật']])
    B1=pkg(470,56,290,'Bill',[(['UC2. Tạo bill'],),['Chọn kiểu chia: đều, số tiền, %'],['Đính kèm ảnh hóa đơn'],['Sửa, xóa bill của mình'],['Xem danh sách, chi tiết bill']],56)
    B2=pkg(470,406,290,'Công nợ và thanh toán',[(['UC3. Xem công nợ, ai trả ai'],),(['UC4. Ghi nhận thanh toán'],),['Xem lịch sử thanh toán'],['Nhắc nợ (sao chép câu nhắc)']])
    B3=pkg(470,668,290,'Thống kê và thành viên',[(['UC5. Xem thống kê'],),['Xem danh sách thành viên'],['Rời nhóm']])
    C1=pkg(800,56,230,'Quản trị nhóm',[['Đổi tên nhóm,','đổi mã mời'],['Xóa thành viên,','chuyển quyền'],['Sửa, xóa mọi bill','và thanh toán'],['Xóa nhóm']],60)
    # include / extend trong gói Bill
    cy=B1[2]; cx=615
    b.append(poly([(cx,cy[0]+19),(cx,cy[1]-19)],NAVY,1.2,'4 3',True)); b.append(text(cx+8,(cy[0]+cy[1])/2+4,'«include»',10,400,GREY,'start'))
    b.append(poly([(cx+115,cy[0]),(cx+126,cy[0]),(cx+126,cy[2]),(cx+115,cy[2])],NAVY,1.2,'4 3',True)); b.append(text(cx+138,(cy[0]+cy[2])/2,'«extend»',10,400,GREY,'middle','transform="rotate(-90 %d %d)"'%(cx+138,(cy[0]+cy[2])/2)))
    # tác nhân
    b.append(actor(50,A1[2][0]+6,'Khách')); b.append(actor(50,A2[2][0]+6,'Người dùng')); b.append(actor(50,B2[2][0]+40,'Thành viên'))
    b.append(actor(915,470,'Trưởng nhóm'))
    k=A1[2][0]+6; b.append(poly([(80,k),(150,k)],sw=1.6))
    n=A2[2][0]+6; b.append(poly([(80,n),(150,n)],sw=1.6)); b.append(poly([(112,n),(112,A1[2][2]),(150,A1[2][2])],sw=1.6)); b.append(poly([(112,A1[2][1]+0),(112,A1[2][1])],sw=1.6))
    m=B2[2][0]+40; sp=448
    b.append(poly([(80,m),(sp,m)],sw=1.6)); b.append(poly([(sp,B1[0]+90),(sp,B3[2][0])],sw=1.6))
    for y in (B1[0]+90,B2[2][0]+40,B3[2][0]): b.append(poly([(sp,y),(470,y)],sw=1.6))
    b.append(poly([(915,C1[1]),(915,430)],sw=1.6))
    # chú thích
    b.append(rect(800,560,230,138,'#fff',GREY,1,6)); b.append(text(915,580,'Chú thích',11.5,700,NAVY))
    b.append(f'<ellipse cx="822" cy="602" rx="11" ry="7" fill="{PINK}" stroke="{NAVY}" stroke-width="1.2"/>'); b.append(text(840,606,'Use case chính của đề',10.5,400,INK,'start'))
    b.append(f'<ellipse cx="822" cy="626" rx="11" ry="7" fill="{PALE}" stroke="{NAVY}" stroke-width="1.2"/>'); b.append(text(840,630,'Use case bổ trợ',10.5,400,INK,'start'))
    b.append(text(812,652,'Thành viên kế thừa quyền',10,400,GREY,'start')); b.append(text(812,666,'của Người dùng; Trưởng nhóm',10,400,GREY,'start')); b.append(text(812,680,'kế thừa quyền của Thành viên.',10,400,GREY,'start'))
    return svg(1040,912,''.join(x for x in b if x))

def architecture():
    b=[]
    def box(x,y,w,h,title,sub,fill=PALE,stroke=NAVY):
        b.append(rect(x,y,w,h,fill,stroke,1.5,6)); b.append(text(x+w/2,y+24,title,13.5,700,stroke if stroke==RED else NAVY))
        for i,s in enumerate(sub): b.append(text(x+w/2,y+44+i*17,s,11.5,400,INK))
    box(300,10,400,56,'Trình duyệt',['React 19, Tailwind CSS 4, shadcn/ui'])
    b.append(rect(20,108,960,396,'#FAFBFD',NAVY,1.3,8,'6 4')); b.append(text(500,130,'Next.js 16 (App Router): một repo, một tiến trình',12.5,700,NAVY))
    box(50,146,420,78,'Route Handlers  /api/*',['kiểm Origin, parse zod .strict()','đổi AppError thành mã HTTP'])
    box(530,146,420,78,'Server Components  (src/app)',['đọc dữ liệu, gọi thẳng service','không fetch lại /api'])
    box(50,262,900,78,'Services  (src/server/services)',['kiểm quyền ở dòng đầu (access.ts), nghiệp vụ','transaction + lockGroup cho mọi ghi làm đổi số dư'])
    box(50,378,280,92,'domain/  (hàm thuần)',['split, balance, settle, money, stats','không import DB hay HTTP'],PINK,RED)
    box(360,378,280,92,'Prisma Client 6',['truy vấn, $transaction','SELECT ... FOR UPDATE'])
    box(670,378,280,92,'storage/  (ảnh hóa đơn)',['kiểm magic bytes, sharp re-encode','chỉ phục vụ qua API có kiểm quyền'])
    box(360,540,280,54,'PostgreSQL 16',['Docker Compose, cổng 5433'],'#fff')
    box(670,540,280,54,'storage/uploads/',['nằm ngoài public/'],'#fff')
    def arrow(x1,y1,x2,y2,label=None,lx=None,ly=None):
        b.append(poly([(x1,y1),(x2,y2)],NAVY,1.6,None,True))
        if label: b.append(text(lx if lx else (x1+x2)/2+8,ly if ly else (y1+y2)/2+4,label,11,400,GREY,'start'))
    arrow(400,66,260,146); arrow(600,66,740,146); b.append(text(322,104,'fetch JSON (ghi)',11,400,GREY,'end')); b.append(text(682,104,'HTML / RSC (đọc)',11,400,GREY,'start'))
    arrow(260,224,260,262); arrow(740,224,740,262)
    arrow(190,340,190,378); arrow(500,340,500,378); arrow(810,340,810,378)
    arrow(500,470,500,540); arrow(810,470,810,540)
    return svg(1000,606,''.join(b))

ENT={
 'User':[('id','PK'),('email','UK'),('passwordHash',''),('name',''),('phone','')],
 'Session':[('id','PK'),('userId','FK'),('expiresAt','')],
 'GroupMember':[('groupId','PK,FK'),('userId','PK,FK'),('role','OWNER|MEMBER'),('joinedAt',''),('leftAt','')],
 'Group':[('id','PK'),('name',''),('inviteCode','UK'),('createdById','FK'),('deletedAt','')],
 'Bill':[('id','PK'),('groupId','FK'),('payerId','FK'),('createdById','FK'),('title',''),('totalAmount','Int'),('splitType','EQUAL|EXACT|PERCENT'),('occurredAt','Date'),('receiptPath',''),('deletedAt',''),('version','Int')],
 'BillShare':[('billId','PK,FK'),('userId','PK,FK'),('amount','Int'),('percentBp','Int')],
 'Payment':[('id','PK'),('groupId','FK'),('fromUserId','FK'),('toUserId','FK'),('createdById','FK'),('amount','Int'),('paidAt',''),('deletedAt',''),('version','Int')],
}
def erd():
    b=[]; pos={}
    def ent(name,x,y,w=200):
        f=ENT[name]; h=28+len(f)*20+6; pos[name]=(x,y,w,h)
        b.append(rect(x,y,w,h,'#fff',NAVY,1.5,4)); b.append(f'<path d="M{x},{y+28} V{y+4} a4,4 0 0 1 4,-4 H{x+w-4} a4,4 0 0 1 4,4 V{y+28} Z" fill="{NAVY}"/>'); b.append(text(x+w/2,y+19,name,13.5,700,'#fff'))
        for i,(n,t) in enumerate(f):
            yy=y+28+i*20+15; b.append(text(x+10,yy,n,11.5,700 if 'PK' in t else 400,INK,'start'))
            if t: b.append(text(x+w-8,yy,t,9.5,700 if t in('PK','UK','FK','PK,FK') else 400,RED if 'K' in t and len(t)<=5 else GREY,'end'))
        if len(f): b.append(poly([(x,y+28),(x+w,y+28)],NAVY,1))
    X=[20,290,560,830]; Y1=20; Y2=330
    ent('Session',X[0],Y1); ent('User',X[1],Y1); ent('GroupMember',X[2],Y1); ent('Group',X[3],Y1,200)
    ent('Payment',X[0],Y2); ent('BillShare',X[1],Y2); ent('Bill',X[2],Y2)
    def card(x,y,s,anchor='middle'): b.append(text(x,y,s,11.5,700,RED,anchor))
    def rel(pts,c1,c2,label=None,lp=None):
        b.append(poly(pts,NAVY,1.4)); card(*c1); card(*c2)
        if label: b.append(text(lp[0],lp[1],label,9.5,400,GREY,lp[2] if len(lp)>2 else 'start'))
    rel([(220,70),(290,70)],(230,62,'N'),(280,62,'1'),'đăng nhập',(255,86,'middle'))
    rel([(490,70),(560,70)],(500,62,'1'),(550,62,'N'),'tham gia',(525,86,'middle'))
    rel([(760,70),(830,70)],(770,62,'N'),(820,62,'1'),'thuộc',(795,86,'middle'))
    rel([(390,154),(390,330)],(400,172,'1'),(400,322,'N'),'chịu phần',(396,250,'start'))
    rel([(460,154),(460,300),(600,300),(600,330)],(470,172,'1'),(610,322,'N'),'trả (payer)',(530,293,'middle'))
    rel([(860,154),(860,240),(660,240),(660,330)],(870,172,'1'),(670,322,'N'),'chứa',(760,233,'middle'))
    rel([(560,400),(490,400)],(550,392,'N'),(500,392,'1'),'chia thành',(525,416,'middle')) if False else None
    rel([(560,372),(490,372)],(550,364,'1'),(500,364,'N'))
    rel([(310,154),(310,250),(120,250),(120,330)],(320,172,'1'),(130,322,'N'),'chuyển / nhận',(215,243,'middle'))
    rel([(990,154),(990,620),(120,620),(120,Y2+28+9*20+6)],(1000,172,'1'),(130,Y2+28+9*20+6+16,'N'),'chứa',(555,613,'middle'))
    b.append(rect(784,330,196,120,'#FAFBFD',GREY,1,6,'5 3')); b.append(text(882,350,'Chú thích',11.5,700,NAVY))
    for i,s in enumerate(['PK khóa chính, FK khóa ngoại,','UK duy nhất. Số 1 và N là','quan hệ một và nhiều.','Không có bảng công nợ: số dư','luôn tính từ Bill, BillShare,','Payment (BR4).']): b.append(text(794,372+i*15,s,10.5,400,INK,'start'))
    return svg(1050,640,''.join(x for x in b if x))

def payflow():
    b=[]
    def node(cx,cy,w,ls,kind='box',fill=PALE,stroke=NAVY,size=14.5):
        h=max(46,len(ls)*19+16)
        if kind=='box': b.append(rect(cx-w/2,cy-h/2,w,h,fill,stroke,1.4,6))
        elif kind=='pill': b.append(rect(cx-w/2,cy-h/2,w,h,fill,stroke,1.4,h/2))
        else: b.append(f'<polygon points="{cx},{cy-h/2-10} {cx+w/2},{cy} {cx},{cy+h/2+10} {cx-w/2},{cy}" fill="{fill}" stroke="{stroke}" stroke-width="1.4"/>')
        b.append(lines(cx,cy,ls,size,700 if kind=='pill' else 400)); return h
    y1=64; y2=210; y3=320
    node(62,y1,104,['Bấm','Ghi nhận'],'pill',PINK,RED); node(212,y1,112,['Hợp lệ?'],'dia')
    node(392,y1,170,['Khóa nhóm,','tính số dư'],'box'); node(590,y1,126,['Tiền >','số nợ?'],'dia')
    node(756,y1,104,['Ghi','Payment'],'box','#E6F2E6','#2E7D32'); node(900,y1,112,['Số dư','tính lại'],'pill')
    node(212,y2,150,['422 hoặc 403,','không ghi gì'],'box','#fff',RED)
    node(590,y2,140,['Đã xác','nhận?'],'dia'); node(590,y3,300,['409 chưa xác nhận:','hỏi lại "Bạn vẫn muốn ghi nhận?"'],'box','#fff',RED)
    def a(pts): b.append(poly(pts,NAVY,1.5,None,True))
    def t(x,y,s,anc='middle'): b.append(text(x,y,s,12.5,400,GREY,anc))
    a([(114,y1),(156,y1)]); a([(268,y1),(307,y1)]); t(288,y1-8,'Có'); a([(477,y1),(527,y1)]); a([(653,y1),(704,y1)]); t(678,y1-8,'Không'); a([(808,y1),(844,y1)])
    a([(212,y1+33),(212,y2-23)]); t(222,y1+66,'Không','start')
    a([(590,y1+33),(590,y2-33)]); t(600,y1+78,'Có','start')
    a([(590,y2+33),(590,y3-27)]); t(600,y2+58,'Chưa','start')
    a([(660,y2),(756,y2),(756,y1+23)]); t(708,y2-8,'Rồi')
    return svg(980,370,''.join(x for x in b if x))
for n,f in (('usecase',usecase),('architecture',architecture),('erd',erd),('flow_payment',payflow)):
    (OUT/f'{n}.svg').write_text(f(),encoding='utf-8'); print('ok',n)
