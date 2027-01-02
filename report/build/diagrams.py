# Vẽ sơ đồ bằng Mermaid (chạy trong Chromium), lưu SVG vào ../assets/diagrams/
import pathlib, json
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent; OUT=ROOT.parent/'assets'/'diagrams'; OUT.mkdir(exist_ok=True)
NAVY='#003366'; RED='#C8102E'
THEME={'theme':'base','themeVariables':{'fontFamily':'Noto Sans','fontSize':'15px','primaryColor':'#EAF0F7','primaryBorderColor':NAVY,'primaryTextColor':'#111111','lineColor':NAVY,'secondaryColor':'#FDECEF','tertiaryColor':'#FFFFFF','clusterBkg':'#F7F9FC','clusterBorder':NAVY,'actorBkg':'#EAF0F7','actorBorder':NAVY,'actorTextColor':'#111','actorLineColor':'#8AA0B8','signalColor':NAVY,'signalTextColor':'#111','noteBkgColor':'#FDECEF','noteBorderColor':RED,'noteTextColor':'#111','labelBoxBkgColor':'#EAF0F7','labelBoxBorderColor':NAVY,'attributeBackgroundColorOdd':'#FFFFFF','attributeBackgroundColorEven':'#F3F6FA'},
       'flowchart':{'htmlLabels':True,'curve':'basis','useMaxWidth':False},'sequence':{'useMaxWidth':False,'mirrorActors':False,'messageMargin':30,'actorMargin':18,'width':118,'wrap':True,'noteAlign':'center','messageFontSize':14,'actorFontSize':14,'noteFontSize':13},'er':{'useMaxWidth':False}}

D={}
D['usecase']='''flowchart LR
  K(["Khách"]):::actor
  U(["Người dùng<br/>đã đăng nhập"]):::actor
  M(["Thành viên<br/>nhóm"]):::actor
  O(["Trưởng<br/>nhóm"]):::actor
  subgraph SYS["Hệ thống Sổ nợ nhóm"]
    direction TB
    A1(["Đăng ký"])
    A2(["Đăng nhập / đăng xuất"])
    A3(["Cập nhật hồ sơ,<br/>đổi mật khẩu"])
    G1(["UC1. Tạo nhóm"])
    G2(["Vào nhóm bằng<br/>link hoặc mã mời"])
    G3(["Xem trang chủ:<br/>nhóm, nợ nổi bật, bill mới"])
    B1(["UC2. Tạo bill"])
    B1a(["Chọn kiểu chia:<br/>đều, số tiền, phần trăm"])
    B1b(["Đính kèm ảnh hóa đơn"])
    B2(["Sửa, xóa bill của mình"])
    D1(["UC3. Xem công nợ nhóm<br/>và gợi ý ai trả ai"])
    D2(["UC4. Ghi nhận thanh toán"])
    D3(["Xem lịch sử bill<br/>và thanh toán"])
    D4(["Nhắc nợ<br/>(sao chép câu nhắc)"])
    S1(["UC5. Xem thống kê"])
    L1(["Rời nhóm"])
    T1(["Đổi tên nhóm,<br/>đổi mã mời"])
    T2(["Xóa thành viên,<br/>chuyển quyền"])
    T3(["Sửa, xóa mọi bill<br/>và thanh toán"])
    T4(["Xóa nhóm"])
  end
  K --> A1
  K --> A2
  U --> A3
  U --> G1
  U --> G2
  U --> G3
  M --> B1
  M --> B2
  M --> D1
  M --> D2
  M --> D3
  M --> D4
  M --> S1
  M --> L1
  O --> T1
  O --> T2
  O --> T3
  O --> T4
  B1 -. "«include»" .-> B1a
  B1 -. "«extend»" .-> B1b
  M -. "là một" .-> U
  O -. "là một" .-> M
  classDef actor fill:#003366,stroke:#003366,color:#fff,font-weight:bold
'''
D['architecture']='''flowchart TB
  BR["Trình duyệt<br/>(React 19, Tailwind, shadcn/ui)"]
  subgraph NEXT["Next.js 16 (App Router), một repo, một tiến trình"]
    direction TB
    RH["Route Handlers /api/*<br/>kiểm Origin, parse zod, đổi AppError thành HTTP"]
    SC["Server Components (src/app)<br/>đọc dữ liệu, gọi thẳng service"]
    SV["Services (src/server/services)<br/>kiểm quyền ở dòng đầu, nghiệp vụ, transaction, lockGroup"]
    DM["domain/ (hàm thuần)<br/>split, balance, settle, money, stats"]
    PR["Prisma Client 6"]
  end
  DB[("PostgreSQL 16<br/>Docker Compose")]
  FS[("storage/uploads<br/>ảnh hóa đơn, ngoài public/")]
  BR -- "fetch JSON (ghi)" --> RH
  BR -- "HTML / RSC (đọc)" --> SC
  RH --> SV
  SC --> SV
  SV --> DM
  SV --> PR
  SV --> FS
  PR --> DB
  classDef core fill:#FDECEF,stroke:#C8102E,color:#111
  class DM core
'''
D['erd']='''erDiagram
  User ||--o{ Session : "đăng nhập"
  User ||--o{ GroupMember : "tham gia"
  Group ||--o{ GroupMember : "có"
  User ||--o{ Group : "tạo (lịch sử)"
  Group ||--o{ Bill : "chứa"
  Group ||--o{ Payment : "chứa"
  User ||--o{ Bill : "trả (payer)"
  Bill ||--|{ BillShare : "chia thành"
  User ||--o{ BillShare : "chịu phần"
  User ||--o{ Payment : "chuyển / nhận"
  User {
    string id PK
    string email UK
    string passwordHash
    string name
    string phone
  }
  Session {
    string id PK "sha256(token)"
    string userId FK
    datetime expiresAt
  }
  Group {
    string id PK
    string name
    string inviteCode UK
    string createdById FK
    datetime deletedAt
  }
  GroupMember {
    string groupId PK,FK
    string userId PK,FK
    enum role "OWNER|MEMBER"
    datetime joinedAt
    datetime leftAt
  }
  Bill {
    string id PK
    string groupId FK
    string payerId FK
    int totalAmount
    enum splitType "EQUAL|EXACT|PERCENT"
    date occurredAt
    string receiptPath
    datetime deletedAt
    int version
  }
  BillShare {
    string billId PK,FK
    string userId PK,FK
    int amount
    int percentBp
  }
  Payment {
    string id PK
    string groupId FK
    string fromUserId FK
    string toUserId FK
    int amount
    datetime paidAt
    datetime deletedAt
    int version
  }
'''
D['seq_bill']='''sequenceDiagram
  autonumber
  actor U as Thành viên
  participant API as Route handler
  participant SV as bill.service
  participant DM as domain/split
  participant DB as PostgreSQL
  U->>API: POST /api/groups/:gid/bills
  API->>API: kiểm Origin, zod
  API->>SV: createBill
  SV->>DB: BEGIN, lockGroup (FOR UPDATE)
  SV->>SV: kiểm quyền và thành viên
  SV->>DM: chia tiền (3 kiểu)
  DM-->>SV: phần chia, tổng đúng
  SV->>DB: ghi Bill và BillShare
  SV->>DB: COMMIT
  SV-->>API: BillDetail (DTO thuần)
  API-->>U: 201 Created
  Note over SV,DB: Lỗi ở bước nào cũng ROLLBACK, không lưu gì (BR7)
'''
D['flow_payment']='''flowchart LR
  S(["Bấm Ghi nhận"]) --> V{"Hợp lệ?"}
  V -- "Không" --> E1["422 hoặc 403<br/>không ghi gì"]
  V -- "Có" --> L["lockGroup, tính số dư<br/>của người chuyển"]
  L --> O{"Tiền > số<br/>đang nợ?"}
  O -- "Không" --> W["Ghi Payment"]
  O -- "Có, chưa xác nhận" --> E2["409 OVERPAYMENT_NOT_CONFIRMED<br/>hỏi: Bạn vẫn muốn ghi nhận?"]
  O -- "Có, đã xác nhận" --> W
  W --> R(["Số dư tính lại ngay<br/>bill gốc không đổi"])
'''
html='''<!doctype html><meta charset=utf-8><style>
@font-face{font-family:'Noto Sans';font-weight:400;src:url(../assets/fonts/noto-sans-vietnamese-400-normal.woff2);unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}
@font-face{font-family:'Noto Sans';font-weight:400;src:url(../assets/fonts/noto-sans-latin-ext-400-normal.woff2);unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'Noto Sans';font-weight:400;src:url(../assets/fonts/noto-sans-latin-400-normal.woff2);unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Noto Sans';font-weight:700;src:url(../assets/fonts/noto-sans-vietnamese-700-normal.woff2);unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}
@font-face{font-family:'Noto Sans';font-weight:700;src:url(../assets/fonts/noto-sans-latin-700-normal.woff2);unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
body{font-family:'Noto Sans'}</style><div id=o></div>'''
(ROOT/'diagrams.html').write_text(html,encoding='utf-8')
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((ROOT/'diagrams.html').as_uri()); pg.add_script_tag(path=str(ROOT/'mermaid.min.js'))
    pg.evaluate("async()=>{await document.fonts.load('400 15px \"Noto Sans\"','Ắ');await document.fonts.load('700 15px \"Noto Sans\"','Ắ');await document.fonts.ready}")
    pg.evaluate("t=>mermaid.initialize(Object.assign({startOnLoad:false,securityLevel:'loose'},t))",THEME)
    for name,src in D.items():
        if name not in ('seq_bill',): continue
        svg=pg.evaluate("async([n,s])=>{const r=await mermaid.render('m_'+n,s);return r.svg}",[name,src])
        if '<svg' not in svg or 'Syntax error' in svg: print('FAIL',name); continue
        (OUT/f'{name}.svg').write_text(svg,encoding='utf-8'); print('ok',name,len(svg))
    print('errors',errs[:3]); b.close()
