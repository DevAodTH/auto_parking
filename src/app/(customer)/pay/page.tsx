/**
 * Route /pay ตาม Customer frame 17: จุดเริ่มค้นหาทะเบียนและจังหวัด
 * ไม่อ่านข้อมูลเอง; PaySearchView เป็น Client Component ที่ subscribe กับ customer/payment/settings stores
 */
import { PaySearchView } from "./_components/search/pay-search-view";

// หน้าเริ่มต้นของ Customer Pay ไม่มี URL query สำหรับค้นหา
export default function PayPage() {
  return <PaySearchView />;
}
