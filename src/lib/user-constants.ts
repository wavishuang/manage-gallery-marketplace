export const STAFF_PERMISSION_OPTIONS = [
  {
    code: "REVIEW_ARTWORKS",
    label: "作品真偽與上架審核",
    desc: "審核新提交作品、二級轉售實拍與退回修訂",
  },
  {
    code: "MANAGE_EXHIBITIONS",
    label: "策展專題與文案發佈",
    desc: "編輯策展文案、上傳封面圖與控制專題上下架",
  },
  {
    code: "RECONCILE_ORDERS",
    label: "銀行匯款核帳與託管撥款",
    desc: "核對買家後五碼、確認收款與釋出逾時訂單",
  },
  {
    code: "MANAGE_USERS",
    label: "人員 KYC 與費率權限控管",
    desc: "核准實名認證、調整專屬佣金與帳號停權",
  },
  {
    code: "MANAGE_RENTALS",
    label: "租賃排程與爭議仲裁",
    desc: "調度換畫物流、48H ROFR 與異常封存",
  },
] as const;
