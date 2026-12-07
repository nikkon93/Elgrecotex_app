import React, { useState, useEffect } from 'react';

import { collection, onSnapshot, addDoc, deleteDoc, doc, updateDoc, query, orderBy, setDoc } from 'firebase/firestore';
import { 
  Package, Users, FileText, BarChart3, Plus, Trash2, Search, Eye, 
  DollarSign, Download, Upload, ArrowLeft, Printer, X, Save, 
  Image as ImageIcon, Home, Pencil, Lock, Tag, Menu, LogOut, ChevronRight, ChevronLeft, Hash, FileDown,
  FileSpreadsheet, Euro, TrendingUp, Wallet, Calendar, ClipboardList
} from 'lucide-react';
import * as XLSX from 'xlsx';
import ImportExcelBtn from './components/ImportExcelBtn.jsx';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { db, auth } from './firebase'; 

 

// --- UTILITY: GREEK DATE FORMATTER (DD/MM/YYYY) ---
const formatGreekDate = (dateStr) => {
  if (!dateStr) return '-';
  if (typeof dateStr === 'string' && dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const [year, month, day] = parts;
      return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
    }
  }
  
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  return dateStr;
};

// --- UTILITY: EXPORT EXCEL ---
const exportData = (data, filename, format = 'xlsx') => {
  try {
    const ws = XLSX.utils.json_to_sheet(data);
    if (format === 'csv') {
      const csv = XLSX.utils.sheet_to_csv(ws);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${filename}.csv`;
      link.click();
    } else {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
      XLSX.writeFile(wb, `${filename}.xlsx`);
    }
  } catch (error) {
    console.error("Export failed:", error);
    alert("Export failed. Please check console.");
  }
};

// --- UTILITY: ORDER ID GENERATOR ---
const generateOrderId = () => {
  const now = new Date();
  const datePart = now.toISOString().slice(0,10).replace(/-/g, '');
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${datePart}-${randomPart}`;
};

// --- UTILITY: PDF DOWNLOADER (NO BROWSER PRINT) ---
const downloadPDF = (elementId, filename) => {
  if (!window.html2pdf) {
    alert("PDF Engine is loading... please wait 3 seconds and try again.");
    return;
  }

  const element = document.getElementById(elementId);
  
  const opt = {
    margin:       10,
    filename:     `${filename}.pdf`,
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2 },
    jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  window.html2pdf().set(opt).from(element).save();
};

// --- 2. LOGIN SCREEN (SECURED WITH FIREBASE AUTH) ---
const LoginScreen = ({ onLogin }) => {
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // ⬇️ Authenticate securely against Firebase servers
      // Make sure this email matches exactly what you typed in the Firebase Console
      await signInWithEmailAndPassword(auth, "admin@elgrecotex.com", input);
      onLogin(true);
    } catch (err) {
      console.error("Login failed:", err.message);
      setError(true);
      setInput('');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900">
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md border-t-8 border-amber-500">
        <div className="text-center mb-8">
          <div className="w-32 h-32 mx-auto mb-4 flex items-center justify-center">
             <img src="/logo.png" alt="Logo" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-3xl font-extrabold text-slate-800">Elgrecotex ERP</h1>
          <p className="text-slate-500 text-sm mt-2 font-medium">Secure Workspace Access</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Access Key</label>
            <input 
              type="password" 
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-4 focus:ring-2 focus:ring-amber-500 focus:border-transparent outline-none transition-all text-slate-800 font-bold"
              placeholder="••••••••"
              value={input}
              onChange={(e) => {setError(false); setInput(e.target.value)}}
              autoFocus
            />
          </div>
          {error && <p className="text-red-500 text-sm text-center font-bold animate-pulse bg-red-50 p-2 rounded">⛔ Incorrect Access Key</p>}
          <button className="w-full bg-amber-500 text-white font-bold py-4 rounded-lg hover:bg-amber-600 transition-transform active:scale-95 shadow-lg flex justify-center items-center gap-2">
            ENTER SYSTEM <ChevronRight size={20}/>
          </button>
        </form>
        <p className="text-center text-slate-300 text-xs mt-8">v5.14 Warehouse Form</p>
      </div>
    </div>
  );
};

// --- 3. BUSINESS LOGIC ---
const calculateWeightedAverageCost = (mainCode, purchases = [], fabrics = []) => {
  let totalValue = 0;
  let totalMeters = 0;
  if (purchases && Array.isArray(purchases)) {
      purchases.forEach(p => (p.items || []).forEach(i => { 
          if (i.fabricCode === mainCode) { 
              totalValue += (parseFloat(i.meters)||0) * (parseFloat(i.pricePerMeter)||0); 
              totalMeters += (parseFloat(i.meters)||0); 
          }
      }));
  }
  if (fabrics && Array.isArray(fabrics)) { 
      const f = fabrics.find(x => x.mainCode === mainCode); 
      (f?.rolls || []).forEach(r => { 
          const p = parseFloat(r.price||0); 
          if(p>0){ totalValue += (parseFloat(r.meters)||0)*p; totalMeters += (parseFloat(r.meters)||0); }
      }); 
  }
  return totalMeters > 0 ? totalValue / totalMeters : 0;
};

const calculateTotalWarehouseValue = (fabrics = [], purchases = []) => {
  let total = 0;
  if (!Array.isArray(fabrics)) return 0;
  fabrics.forEach(f => { 
      const avgPrice = calculateWeightedAverageCost(f.mainCode, purchases, fabrics); 
      (f.rolls || []).forEach(r => { 
          total += (parseFloat(r.meters || 0) * (parseFloat(r.price || 0) || avgPrice)); 
      }); 
  });
  return total;
};

// --- INVOICE VIEWERS ---
// --- INVOICE VIEWERS ---
const InvoiceViewer = ({ invoice, type, customers = [], onBack }) => {
  const fmt = (val) => (parseFloat(val) || 0).toFixed(2);
  
  // Format today's date as "19 Nov 2026"
  const todayFormatted = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const clientName = invoice.customer || invoice.supplier || invoice.company || 'Client';
  const pdfName = type === 'Sales'
    ? `Order_Confirmed_${clientName}_${todayFormatted}`
    : `${type}_Invoice_${invoice.invoiceNo || 'Draft'}`;

  // Look up the customer's phone number
  const customerInfo = customers.find(c => c.name === (invoice.customer || invoice.supplier || invoice.company));

  return (
    <div className="bg-gray-100 min-h-screen p-8 animate-in fade-in flex flex-col items-center">
      <div className="w-full max-w-4xl mb-6 flex justify-between items-center print:hidden">
          <button onClick={onBack} className="bg-white text-slate-700 px-6 py-2 rounded-lg font-bold shadow-sm hover:bg-slate-50 border flex items-center gap-2"><ArrowLeft size={18}/> Back to List</button>
          <button onClick={() => downloadPDF('printable-content', pdfName)} className="bg-red-600 text-white px-6 py-2 rounded-lg font-bold shadow-md hover:bg-red-700 flex items-center gap-2 animate-bounce">
            <FileDown size={18}/> Download PDF
          </button>
      </div>

      <div id="printable-content" className="bg-white p-12 rounded-xl shadow-2xl w-full max-w-4xl border border-gray-200">
        <div className="flex justify-between items-start mb-12 border-b pb-8">
            <div>
              <img src="/logo.png" className="h-20 mb-4 object-contain" alt="Logo" style={{maxHeight:'80px'}}/>
              <h1 className="text-4xl font-bold text-slate-800 tracking-tight">Elgrecotex</h1>
              <p className="text-slate-500 font-medium mt-1">Premium Textiles</p>
            </div>
            <div className="text-right">
              <h2 className="text-3xl font-bold text-slate-800 uppercase tracking-widest">
                {type === 'Sales' ? 'ORDER CONFIRMED' : `${type} INVOICE`}
              </h2>
              <p className="text-slate-500 font-mono mt-1 text-lg">#{invoice.invoiceNo}</p>
              {invoice.orderId && <p className="text-slate-400 text-xs mt-1 font-mono">Ref: {invoice.orderId}</p>}
              <p className="text-slate-500 text-sm mt-1">{formatGreekDate(invoice.date)}</p>
            </div>
        </div>

        <div className="grid grid-cols-2 gap-12 mb-12">
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Bill To</h3>
              <p className="text-xl font-bold text-slate-800">{invoice.customer || invoice.supplier || invoice.company}</p>
              {customerInfo?.phone && <p className="text-sm text-slate-500 mt-1">Phone: {customerInfo.phone}</p>}
              {(invoice.vatNumber || invoice.taxId) && <p className="text-sm text-slate-500 mt-1">VAT/Tax ID: {invoice.vatNumber || invoice.taxId}</p>}
            </div>
            <div className="text-right">
              {invoice.status && (
                <>
                 <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Status</h3>
                 <span className={`px-4 py-1 rounded-full text-sm font-bold border ${invoice.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{invoice.status || 'Processed'}</span>
                </>
              )}
            </div>
        </div>

        <div className="border rounded-lg overflow-hidden mb-12">
            <table className="w-full">
               <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                   <tr>
                       <th className="text-left py-4 px-4 font-bold">Fabric Code</th>
                       <th className="text-left py-4 px-4 font-bold">Roll Code</th>
                       <th className="text-left py-4 px-4 font-bold">Description</th>
                       <th className="text-center py-4 px-4 font-bold">Qty</th>
                       <th className="text-right py-4 px-4 font-bold">Price</th>
                       <th className="text-right py-4 px-4 font-bold">Total</th>
                   </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                  {(invoice.items || []).map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-4 px-4 font-bold text-slate-700">{item.fabricCode}</td>
                        <td className="py-4 px-4 font-mono text-blue-600 text-xs">{item.subCode || item.rollCode || '-'}</td>
                        <td className="py-4 px-4 text-slate-500 text-sm">{item.description || item.designCol || '-'}</td>
                        <td className="py-4 px-4 text-center font-mono text-slate-600">{fmt(item.meters)}m</td>
                        <td className="py-4 px-4 text-right font-mono text-slate-600">€{fmt(item.pricePerMeter || item.price)}</td>
                        <td className="py-4 px-4 text-right font-bold text-slate-800">€{fmt(item.totalPrice)}</td>
                      </tr>
                  ))}
               </tbody>
            </table>
        </div>

        <div className="flex justify-end">
            <div className="w-72 space-y-3">
                <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>€{fmt(invoice.subtotal)}</span></div>
                <div className="flex justify-between text-slate-500"><span>VAT ({invoice.vatRate}%)</span><span>€{fmt(invoice.vatAmount)}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-4 text-2xl font-bold text-slate-900"><span>Total</span><span>€{fmt(invoice.finalPrice)}</span></div>
            </div>
        </div>
        
        <div className="mt-12 text-center text-xs text-slate-400 border-t pt-4">
            Thank you for your business.
        </div>
      </div>
    </div>
  );
};

const SampleSlipViewer = ({ sampleLog, onBack }) => {
  const pdfName = `SampleSlip_${sampleLog.customer || 'Draft'}`;

  return (
    <div className="bg-gray-100 min-h-screen p-8 animate-in fade-in flex flex-col items-center">
      <div className="w-full max-w-3xl mb-6 flex justify-between items-center print:hidden">
          <button onClick={onBack} className="bg-white text-slate-700 px-6 py-2 rounded-lg font-bold shadow-sm hover:bg-slate-50 border flex items-center gap-2"><ArrowLeft size={18}/> Back to Samples</button>
          <button onClick={() => downloadPDF('printable-content', pdfName)} className="bg-red-600 text-white px-6 py-2 rounded-lg font-bold shadow-md hover:bg-red-700 flex items-center gap-2 animate-bounce"><FileDown size={18}/> Download PDF</button>
      </div>

      <div id="printable-content" className="bg-white p-12 rounded-xl shadow-2xl w-full max-w-3xl border border-gray-200">
        <div className="border-b-2 border-purple-500 pb-8 mb-8 flex justify-between items-start">
            <div>
              <img src="/logo.png" className="h-20 mb-4 object-contain" alt="Logo" style={{maxHeight:'80px'}}/>
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Sample Packing Slip</h1>
              <p className="text-purple-600 font-bold mt-1">Elgrecotex</p>
            </div>
            <div className="text-right"><p className="font-mono text-lg text-slate-600">{formatGreekDate(sampleLog.date)}</p><p className="text-slate-400 text-sm mt-1">Sent via: {sampleLog.carrier || 'Standard Post'}</p></div>
        </div>
        <div className="mb-12 bg-purple-50 p-6 rounded-lg border border-purple-100">
            <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-2">Prepared For</h3>
            <p className="text-2xl font-bold text-purple-900">{sampleLog.customer}</p>
            <p className="text-purple-700 italic mt-1">{sampleLog.notes}</p>
        </div>
        <table className="w-full mb-12 border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-100 text-slate-400 text-sm uppercase">
                <th className="text-left py-3 px-4">Fabric</th>
                <th className="text-left py-3 px-4">Details</th>
                <th className="text-right py-3 px-4">Length</th>
                <th className="text-right py-3 px-4">Offer Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {(sampleLog.items || []).map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-4 px-4 font-bold text-slate-700">{(item || {}).fabricCode || '-'}</td>
                    <td className="py-4 px-4 text-slate-500">{(item || {}).description || '-'}</td>
                    <td className="py-4 px-4 text-right font-mono font-bold text-slate-800 bg-slate-50 rounded">{(item || {}).meters ? `${item.meters}m` : 'Swatch'}</td>
                    <td className="py-4 px-4 text-right font-mono font-bold text-purple-700">{(item || {}).price ? `€${item.price}` : '-'}</td>
                  </tr>
              ))}
            </tbody>
        </table>
        <div className="mt-12 text-center text-xs text-slate-400 border-t pt-4">
            Sample Shipment Document
        </div>
      </div>
    </div>
  );
};

// --- NEW ORDER PDF VIEWER ---
// --- NEW ORDER PDF VIEWER ---
const OrderViewer = ({ order, customers = [], onBack }) => {
  const pdfName = `Order_Request_${order.orderId}`;

  // Look up the customer's phone number
  const customerInfo = customers.find(c => c.name === order.customer);

  return (
    <div className="bg-gray-100 min-h-screen p-8 animate-in fade-in flex flex-col items-center">
      <div className="w-full max-w-5xl mb-6 flex justify-between items-center print:hidden">
          <button onClick={onBack} className="bg-white text-slate-700 px-6 py-2 rounded-lg font-bold shadow-sm hover:bg-slate-50 border flex items-center gap-2"><ArrowLeft size={18}/> Back to Orders</button>
          <button onClick={() => downloadPDF('printable-order', pdfName)} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold shadow-md hover:bg-indigo-700 flex items-center gap-2 animate-bounce">
            <FileDown size={18}/> Download PDF
          </button>
      </div>

      <div id="printable-order" className="bg-white p-12 rounded-xl shadow-2xl w-full max-w-5xl border border-gray-200">
        <div className="flex justify-between items-start mb-12 border-b pb-8">
            <div>
              <img src="/logo.png" className="h-20 mb-4 object-contain" alt="Logo" style={{maxHeight:'80px'}}/>
              <h1 className="text-4xl font-bold text-slate-800 tracking-tight">Order Request</h1>
              <p className="text-indigo-600 font-bold mt-1">Elgrecotex Warehouse</p>
            </div>
            <div className="text-right">
              <h2 className="text-3xl font-bold text-slate-800 uppercase tracking-widest">ORDER</h2>
              <p className="text-slate-500 font-mono mt-1 text-lg">{order.orderId}</p>
              <p className="text-slate-500 text-sm mt-1">{formatGreekDate(order.date)}</p>
            </div>
        </div>

        <div className="grid grid-cols-2 gap-12 mb-8">
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Requested By</h3>
              <p className="text-xl font-bold text-slate-800">{order.customer}</p>
              {customerInfo?.phone && <p className="text-sm text-slate-500 mt-1">Phone: {customerInfo.phone}</p>}
              {customerInfo?.vatNumber && <p className="text-sm text-slate-500 mt-1">VAT: {customerInfo.vatNumber}</p>}
              {order.notes && <p className="text-sm text-indigo-700 mt-2 bg-indigo-50 p-2 rounded inline-block">📝 {order.notes}</p>}
            </div>
            <div className="text-right">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Overall Status</h3>
              <span className={`px-4 py-1 rounded-full text-sm font-bold border ${
                  order.overallStatus === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                  order.overallStatus === 'Partial' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                  'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                  {order.overallStatus || 'Pending'}
              </span>
            </div>
        </div>

        <div className="border border-slate-300 rounded-lg overflow-hidden mb-12">
            <table className="w-full">
               <thead className="bg-slate-100 text-slate-600 text-xs uppercase tracking-wider">
   <tr>
       <th className="text-left py-4 px-4 font-bold border-b border-slate-300">Fabric Code</th>
       <th className="text-left py-4 px-4 font-bold border-b border-slate-300">Roll / Color</th>
       <th className="text-right py-4 px-4 font-bold border-b border-slate-300">Requested Qty</th>
       <th className="text-center py-4 px-4 font-bold border-l-2 border-slate-300 border-b w-[180px]">Roll ID</th>
       <th className="text-center py-4 px-2 font-bold border-l border-slate-300 border-b w-[80px]">Roll Meters</th>
       <th className="text-center py-4 px-2 font-bold border-l border-slate-300 border-b w-[80px]">Weight</th>
       <th className="text-center py-4 px-4 font-bold border-l-2 border-slate-300 border-b">Item Status</th>
   </tr>
</thead>
               <tbody className="divide-y divide-slate-200">
                  {(order.items || []).map((item, idx) => (
                      <tr key={idx} className={item.isPreorder ? "bg-amber-50/40" : "bg-white"}>
                        <td className="py-4 px-4 font-bold text-slate-700">
                          {item.fabricCode}
                          {item.isPreorder && <span className="block text-[10px] text-amber-600 uppercase mt-1">Pre-order</span>}
                        </td>
                        <td className="py-4 px-4 text-slate-600">
                            <span className={`font-mono text-xs mr-2 ${item.isPreorder ? 'text-amber-600 font-bold bg-amber-100 px-1 rounded' : 'text-blue-600'}`}>{item.subCode || item.rollCode || '-'}</span>
                            {item.rollColor && <span>({item.rollColor})</span>}
                        </td>
                        <td className="py-4 px-4 text-right font-mono font-bold text-slate-800">{item.requestedMeters}m</td>
                        
                        {/* Empty cells for manual warehouse entry */}
                        <td className="py-4 px-4 border-l-2 border-slate-300 bg-slate-50/50"></td>
                        <td className="py-4 px-4 border-l border-slate-300 bg-slate-50/50"></td>
                        <td className="py-4 px-4 border-l border-slate-300 bg-slate-50/50"></td>
                        
                        {/* Existing Status */}
                        <td className="py-4 px-4 text-center border-l-2 border-slate-300 bg-white">
                           <span className={`px-3 py-1 rounded-full text-[10px] uppercase font-bold border ${
                              item.status === 'Fulfilled' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              item.status === 'Unavailable' ? 'bg-red-50 text-red-700 border-red-200' :
                              'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                              {item.status || 'Pending'}
                            </span>
                        </td>
                      </tr>
                  ))}
               </tbody>
            </table>
        </div>
      </div>
    </div>
  );
};

// --- HELPER: DASHBOARD CARD ---
const DashboardCard = ({ title, value, subValue, icon: Icon, color, onClick }) => {
  const colors = { 
    blue: "bg-blue-50 text-blue-600 border-blue-100", 
    emerald: "bg-emerald-50 text-emerald-600 border-emerald-100", 
    purple: "bg-purple-50 text-purple-600 border-purple-100", 
    amber: "bg-amber-50 text-amber-600 border-amber-100",
    red: "bg-red-50 text-red-600 border-red-100",
    indigo: "bg-indigo-50 text-indigo-600 border-indigo-100"
  };
  return (
    <div onClick={onClick} className={`bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer group`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">{title}</p>
          <h4 className="text-3xl font-extrabold text-slate-800">{value}</h4>
          {subValue && <p className="text-xs font-medium text-slate-400 mt-2">{subValue}</p>}
        </div>
        <div className={`p-3 rounded-xl ${colors[color]}`}><Icon size={24} /></div>
      </div>
    </div>
  );
};

// --- MAIN DASHBOARD ---
const Dashboard = ({ fabrics = [], orders = [], purchases = [], expenses = [], samples = [], suppliers = [], customers = [], customerOrders = [], dateRangeStart, dateRangeEnd, onNavigate }) => {
  
  // 1. FILTER DATA BY DATE
  const filteredPurchases = (purchases || []).filter(p => p.date >= dateRangeStart && p.date <= dateRangeEnd);
  const filteredOrders = (orders || []).filter(o => o.date >= dateRangeStart && o.date <= dateRangeEnd);
  const filteredExpenses = (expenses || []).filter(e => e.date >= dateRangeStart && e.date <= dateRangeEnd);

  // 2. CALCULATE METRICS
  const totalStockMeters = (fabrics || []).reduce((sum, f) => sum + (f.rolls || []).reduce((s, r) => s + (parseFloat(r.meters) || 0), 0), 0);
  
  const totalActiveRolls = (fabrics || []).reduce((sum, f) => {
      return sum + (f.rolls || []).filter(r => (parseFloat(r.meters) || 0) > 0).length;
  }, 0);

  const netPurchases = filteredPurchases.reduce((s, p) => s + (parseFloat(p.subtotal) || 0), 0);
  const netExpenses = filteredExpenses.reduce((s, e) => s + (parseFloat(e.amount || e.netPrice) || 0), 0);
  const totalRevenue = filteredOrders.reduce((s, o) => s + (parseFloat(o.subtotal) || 0), 0);
  
  const vatPaid = filteredPurchases.reduce((s, p) => s + (parseFloat(p.vatAmount) || 0), 0) + filteredExpenses.reduce((s, e) => s + (parseFloat(e.vatAmount) || 0), 0);
  const vatCollected = filteredOrders.reduce((s, o) => s + (parseFloat(o.vatAmount) || 0), 0);
  
  const totalCashOut = filteredPurchases.reduce((s, p) => s + (parseFloat(p.finalPrice) || 0), 0) + filteredExpenses.reduce((s, e) => s + (parseFloat(e.finalPrice || e.amount) || 0), 0);
  const netProfit = totalRevenue - (netPurchases + netExpenses);
  
  // 3. PENDING LOGIC
  const pendingInvoices = orders.filter(o => o.status === 'Pending').length;
  const pendingCustomerOrders = (customerOrders || []).filter(o => o.overallStatus === 'Pending' || o.overallStatus === 'Partial').length;

  // 4. EXPORT FUNCTION
  const handleFullExport = () => {
    try {
      const wb = XLSX.utils.book_new();
      
      // A. Inventory 
      const inv = fabrics.flatMap(f => (f.rolls || []).map(r => ({ 
        "Date Added": formatGreekDate(r.dateAdded),
        "Fabric Code": f.mainCode, 
        "Fabric Name": f.name, 
        "Supplier": f.supplier || '-',
        "Roll Code": r.subCode || '-', 
        "Meters": parseFloat(r.meters || 0), 
        "Width": r.width || '-', 
        "Loc": r.location || '-', 
        "Price": parseFloat(r.price || 0)
      })));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(inv), "Inventory");

      // B. Sales 
      const sal = orders.flatMap(o => {
        const orderMetersTotal = (o.items || []).reduce((sum, item) => sum + (parseFloat(item.meters) || 0), 0);
        return (o.items || []).map(i => ({ 
          "Date": formatGreekDate(o.date), 
          "Invoice": o.invoiceNo, 
          "Customer": o.customer, 
          "Fabric": i.fabricCode, 
          "Roll Code": i.subCode || '-',
          "Auto ID": i.rollId || '-',
          "Item Qty": parseFloat(i.meters || 0), 
          "Total Invoice Meters": parseFloat(orderMetersTotal.toFixed(2)),
          "Net Price": parseFloat(i.totalPrice || 0),
          "Order Status": o.status || 'Pending',
          "Payment Status": o.paymentStatus || 'Unpaid',
          "COD": o.isCOD ? "Yes" : "No"
        }));
      });
      const totalSalesMeters = sal.reduce((acc, row) => acc + (parseFloat(row["Item Qty"]) || 0), 0);
      sal.push({ "Date": "TOTAL METERS", "Item Qty": parseFloat(totalSalesMeters.toFixed(2)) });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sal), "Sales");

      // C. Purchases
      const pur = purchases.flatMap(p => {
        const purchaseMetersTotal = (p.items || []).reduce((sum, item) => sum + (parseFloat(item.meters) || 0), 0);
        return (p.items || []).map(i => ({ 
          "Date": formatGreekDate(p.date), 
          "Supplier": p.supplier, 
          "Invoice": p.invoiceNo, 
          "Fabric": i.fabricCode, 
          "Roll Code": i.subCode || '-',
          "Item Qty": parseFloat(i.meters || 0), 
          "Total Invoice Meters": parseFloat(purchaseMetersTotal.toFixed(2)),
          "Net Price": parseFloat(i.totalPrice || 0) 
        }));
      });
      const totalPurchasedMeters = pur.reduce((acc, row) => acc + (parseFloat(row["Item Qty"]) || 0), 0);
      pur.push({ "Date": "TOTAL METERS", "Item Qty": parseFloat(totalPurchasedMeters.toFixed(2)) });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pur), "Purchases");

      // D. Expenses
      const exp = (expenses || []).map(e => {
        const itemDesc = Array.isArray(e.items) ? e.items.map(i => i.description).join(", ") : "";
        const finalDesc = e.description || itemDesc || '-';
        let finalTotal = parseFloat(e.totalAmount || e.amount || e.finalPrice || 0);
        if (finalTotal === 0 && Array.isArray(e.items)) {
          finalTotal = e.items.reduce((sum, item) => sum + parseFloat(item.totalPrice || item.total || 0), 0);
        }
        const vat = parseFloat(e.vatAmount || e.vat || 0);
        let net = parseFloat(e.netAmount || e.net || e.netPrice || 0);
        if (net === 0 && finalTotal > 0) net = finalTotal - vat;

        return {
          "Date": formatGreekDate(e.date),
          "Company": e.entity || e.supplier || e.company || '-', 
          "Tax ID": e.taxId || e.vatNumber || '-',
          "Invoice #": e.invoiceNo || '-',
          "Description": finalDesc,
          "Net Value": parseFloat(net.toFixed(2)),
          "VAT": parseFloat(vat.toFixed(2)),
          "Total": parseFloat(finalTotal.toFixed(2))
        };
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exp), "Expenses");

      // E. Samples
      const sam = (samples || []).flatMap(s => (s.items || []).map(i => ({ 
        "Date": formatGreekDate(s.date), 
        "Customer": s.customer, 
        "Fabric": i.fabricCode, 
        "Description": i.description || '-',
        "Meters": i.meters || 'Swatch',
        "Notes": s.notes || '' 
      })));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sam), "Samples");

      // F. Customer Orders (NEW SECTION)
      const custOrdExp = (customerOrders || []).flatMap(o => {
        if (!o.items || o.items.length === 0) {
            return [{ "Date": formatGreekDate(o.date), "Order ID": o.orderId, "Customer": o.customer, "Overall Status": o.overallStatus || 'Empty', "Notes": o.notes || '-', "Fabric": "-", "Roll / Color": "-", "Meters Req": 0, "Item Status": "-" }];
        }
        return (o.items || []).map(i => {
          // Format the roll and color output nicely
          let rollDetails = i.subCode || '-';
          if (i.rollColor) rollDetails += ` (${i.rollColor})`;

          return { 
            "Date": formatGreekDate(o.date), 
            "Order ID": o.orderId,
            "Customer": o.customer, 
            "Overall Status": o.overallStatus || 'Pending',
            "Notes": o.notes || '-',
            "Fabric Code": i.fabricCode || '-', 
            "Roll / Color": rollDetails,
            "Meters Req": parseFloat(i.requestedMeters || 0),
            "Item Status": i.status || 'Pending'
          };
        });
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(custOrdExp), "Customer_Orders");

      // Directories
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(suppliers || []), "Suppliers");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(customers || []), "Customers");

      XLSX.writeFile(wb, `ElGrecoTex_Full_Backup_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (e) { alert("Export failed: " + e.message); }
  };

  return (
    <div className="space-y-8 animate-in fade-in">
      {/* HEADER */}
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl border shadow-sm">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Financial Overview</h2>
          <p className="text-slate-500">Selected: {dateRangeStart} to {dateRangeEnd}</p>
        </div>
        <button onClick={handleFullExport} className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg flex items-center gap-2 hover:bg-emerald-700 transition-all">
          <FileSpreadsheet size={20}/> Export Full Backup
        </button>
      </div>

      {/* METRIC CARDS - UPDATED GRID FOR 6 CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-6">
        <DashboardCard title="Stock Meters" value={`${totalStockMeters.toFixed(1)}m`} icon={Package} color="blue" onClick={() => onNavigate('inventory')}/>
        <DashboardCard title="Active Rolls" value={totalActiveRolls} icon={Tag} color="purple" onClick={() => onNavigate('inventory')}/>
        <DashboardCard title="Net Revenue" value={`€${totalRevenue.toFixed(2)}`} icon={TrendingUp} color="emerald" onClick={() => onNavigate('salesinvoices')}/>
        
        {/* RENAMED AND UPDATED */}
        <DashboardCard title="Pending Invoices" value={pendingInvoices} icon={Hash} color="amber" onClick={() => onNavigate('salesinvoices')}/>
        
        {/* NEW CARD FOR CUSTOMER ORDERS */}
        <DashboardCard title="Pending Orders" value={pendingCustomerOrders} icon={ClipboardList} color="indigo" onClick={() => onNavigate('customerorders')}/>
        
        <DashboardCard title="Net Profit" value={`€${netProfit.toFixed(2)}`} icon={Wallet} color={netProfit >= 0 ? "emerald" : "red"} onClick={() => onNavigate('dashboard')}/>
      </div>

      {/* DETAILED MONEY FLOW */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-8 rounded-2xl border shadow-sm">
          <h3 className="font-bold text-slate-400 uppercase tracking-widest text-xs mb-6">Money Out (Expenses)</h3>
          <div className="space-y-4">
            <div className="flex justify-between border-b pb-2"><span>Fabric Purchases (Net)</span><span className="font-bold">€{netPurchases.toFixed(2)}</span></div>
            <div className="flex justify-between border-b pb-2"><span>Other Expenses (Net)</span><span className="font-bold">€{netExpenses.toFixed(2)}</span></div>
            <div className="flex justify-between border-b pb-2 text-slate-400 italic"><span>VAT Paid to Suppliers</span><span>€{vatPaid.toFixed(2)}</span></div>
            <div className="pt-4 flex justify-between text-xl font-black text-red-600"><span>TOTAL CASH OUT</span><span>€{totalCashOut.toFixed(2)}</span></div>
          </div>
        </div>

        <div className="bg-white p-8 rounded-2xl border shadow-sm">
          <h3 className="font-bold text-slate-400 uppercase tracking-widest text-xs mb-6">Money In (Income)</h3>
          <div className="space-y-4">
            <div className="flex justify-between border-b pb-2"><span>Sales Revenue (Net)</span><span className="font-bold text-emerald-600">€{totalRevenue.toFixed(2)}</span></div>
            <div className="flex justify-between border-b pb-2 text-slate-400 italic"><span>VAT Collected from Customers</span><span>€{vatCollected.toFixed(2)}</span></div>
            <div className="flex justify-between border-b pb-2"><span>VAT Balance (Payable)</span><span className={`font-bold ${vatCollected - vatPaid > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>€{(vatCollected - vatPaid).toFixed(2)}</span></div>
            <div className="pt-4 flex justify-between text-xl font-black text-slate-900"><span>GROSS TOTAL</span><span>€{(totalRevenue + vatCollected).toFixed(2)}</span></div>
          </div>
        </div>
      </div>

      {/* QUICK ACTIONS BUTTONS */}
      <div className="bg-white p-6 rounded-2xl border shadow-sm">
         <h3 className="font-bold text-slate-800 mb-4">Quick Actions</h3>
         <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <button onClick={() => onNavigate('salesinvoices')} className="p-4 border rounded-xl hover:bg-slate-50 text-left transition-colors"><div className="font-bold text-blue-600 mb-1">New Sale</div><div className="text-xs text-slate-400">Invoice & Stock</div></button>
            <button onClick={() => onNavigate('purchases')} className="p-4 border rounded-xl hover:bg-slate-50 text-left transition-colors"><div className="font-bold text-emerald-600 mb-1">New Purchase</div><div className="text-xs text-slate-400">Add Stock</div></button>
            <button onClick={() => onNavigate('customerorders')} className="p-4 border rounded-xl hover:bg-slate-50 text-left transition-colors"><div className="font-bold text-indigo-600 mb-1">New Order</div><div className="text-xs text-slate-400">Track Fulfillment</div></button>
            <button onClick={() => onNavigate('samples')} className="p-4 border rounded-xl hover:bg-slate-50 text-left transition-colors"><div className="font-bold text-purple-600 mb-1">Samples</div><div className="text-xs text-slate-400">Log Shipments</div></button>
         </div>
      </div>
    </div>
  );
};

// --- HELPER COMPONENT: HIGHLIGHT TEXT ---
const HighlightText = ({ text, highlight }) => {
  const strText = String(text || '');
  const strHighlight = String(highlight || '').trim();
  if (!strHighlight) return <span>{strText}</span>;
  const index = strText.toLowerCase().indexOf(strHighlight.toLowerCase());
  if (index === -1) return <span>{strText}</span>;
  return (
    <span>
      {strText.substring(0, index)}
      <mark className="bg-yellow-300 text-black rounded px-0.5 font-bold">
        {strText.substring(index, index + strHighlight.length)}
      </mark>
      {strText.substring(index + strHighlight.length)}
    </span>
  );
};

// --- 5. INVENTORY TAB ---
const InventoryTab = ({ fabrics = [], purchases = [], suppliers = [], onBack }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddFabric, setShowAddFabric] = useState(false);
  const [editingFabric, setEditingFabric] = useState(null);
  const [addRollOpen, setAddRollOpen] = useState(null);
  const [editRollMode, setEditRollMode] = useState(false);
  
  const [newFabricData, setNewFabricData] = useState({ mainCode: '', name: '', color: '', supplier: '', salePrice: '', width: '', link: '' });
  
  const [currentRoll, setCurrentRoll] = useState({ 
    rollId: '', subCode: '', description: '', designCol: '', 
    meters: '', location: '', price: '', dateAdded: '' 
  });

  const generateRollId = () => String(Math.floor(10000000 + Math.random() * 90000000));

  const handleExportInventory = () => {
    try {
      const exportData = fabrics.flatMap(f => (f.rolls || []).map(r => ({
        "Date Added": r.dateAdded || '-', 
        "Fabric Code": f.mainCode,
        "Fabric Name": f.name,
        "Roll Code": r.subCode || '-',
        "Roll ID": r.rollId || '-',
        "Description": r.description || '-',
        "Location": r.location || '-', 
        "Price": parseFloat(r.price || f.salePrice || 0),
        "Meters": parseFloat(r.meters || 0)
      })));
      
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Inventory_For_Sale");
      XLSX.writeFile(wb, `Bulk_Sale_Template_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (error) {
      alert("Failed to export inventory: " + error.message);
    }
  };

  const handleCleanEmptyRolls = async () => {
    if (!window.confirm("Are you sure you want to delete all empty rolls (0 meters)? This cannot be undone.")) return;

    try {
      let deletedCount = 0;

      for (const fabric of fabrics) {
        const originalRollCount = (fabric.rolls || []).length;
        const keptRolls = (fabric.rolls || []).filter(r => parseFloat(r.meters || 0) > 0);

        if (keptRolls.length !== originalRollCount) {
          deletedCount += (originalRollCount - keptRolls.length);
          await updateDoc(doc(db, "fabrics", fabric.id), { rolls: keptRolls });
        }
      }

      alert(`Database Cleaned! Successfully removed ${deletedCount} empty rolls.`);
    } catch (error) {
      console.error("Error cleaning rolls:", error);
      alert("Failed to clean empty rolls.");
    }
  };

  const handleFixOldIds = async () => {
    if (!window.confirm("Convert all old 13-digit Roll IDs to the new 8-digit format? (Only do this if you haven't printed stickers yet!)")) return;

    try {
      let updatedRollsCount = 0;

      for (const fabric of fabrics) {
        let needsUpdate = false;
        
        const updatedRolls = (fabric.rolls || []).map(r => {
          const currentId = String(r.rollId || '');
          if (currentId.length > 8 || currentId.includes('.') || currentId.includes('e') || currentId.includes('EG-')) {
            needsUpdate = true;
            updatedRollsCount++;
            return { ...r, rollId: generateRollId() };
          }
          return r;
        });

        if (needsUpdate) {
          await updateDoc(doc(db, "fabrics", fabric.id), { rolls: updatedRolls });
        }
      }

      alert(`Success! Updated ${updatedRollsCount} old rolls to the new 8-digit ID format.`);
    } catch (error) {
      console.error("Error updating IDs:", error);
      alert("Failed to update Roll IDs.");
    }
  };

  const handleAddFabric = async () => {
    if (newFabricData.mainCode && newFabricData.name) {
      try {
        await addDoc(collection(db, "fabrics"), { ...newFabricData, rolls: [], createdAt: new Date().toISOString() });
        setShowAddFabric(false);
        setNewFabricData({ mainCode: '', name: '', color: '', supplier: '', salePrice: '', width: '', link: '' });
      } catch (e) { alert("Error: " + e.message); }
    }
  };

  const handleUpdateFabric = async () => {
    try {
      if (editingFabric?.id) {
        const { id, ...data } = editingFabric;
        await updateDoc(doc(db, "fabrics", id), data);
        setEditingFabric(null);
      }
    } catch (e) { console.error(e); }
  };

  const handleSaveRoll = async (fabricId) => {
    try {
      if(currentRoll.subCode && currentRoll.meters) {
        const fabric = fabrics.find(f => f.id === fabricId);
        let updatedRolls = Array.isArray(fabric?.rolls) ? [...fabric.rolls] : [];
        
        const finalDate = currentRoll.dateAdded || new Date().toISOString().split('T')[0];
        const rollToSave = { 
            ...currentRoll, 
            dateAdded: finalDate,
            rollId: currentRoll.rollId || generateRollId() 
        };

        if(editRollMode) {
          updatedRolls = updatedRolls.map(r => r.rollId === currentRoll.rollId ? rollToSave : r);
        } else {
          updatedRolls.push(rollToSave);
        }
        
        await updateDoc(doc(db, "fabrics", fabricId), { rolls: updatedRolls });
        setAddRollOpen(null);
        setEditRollMode(false);
        setCurrentRoll({ rollId: '', subCode: '', description: '', designCol: '', meters: '', location: '', price: '', dateAdded: '' });
      }
    } catch (e) { alert("Error: " + e.message); }
  };

  const handleDeleteRoll = async (fabricId, rollId) => { 
    if(!window.confirm("Delete this roll permanently?")) return;
    try {
      const fabric = fabrics.find(f => f.id === fabricId);
      const updatedRolls = (fabric.rolls || []).filter(r => r.rollId !== rollId); 
      await updateDoc(doc(db, "fabrics", fabricId), { rolls: updatedRolls }); 
    } catch (e) { alert(e.message); }
  };

  const handleDeleteFabric = async (fabricId, rollsCount) => {
    if (rollsCount > 0) {
      alert("Cannot delete a fabric that still has rolls. Please delete all rolls first.");
      return;
    }
    if (!window.confirm("Are you sure you want to delete this fabric completely? This action cannot be undone.")) return;
    
    try {
      await deleteDoc(doc(db, "fabrics", fabricId));
    } catch (e) { 
      alert("Error deleting fabric: " + e.message); 
    }
  };

  const filtered = (fabrics || []).filter(f => {
    try {
      const s = String(searchTerm || '').toLowerCase().trim();
      if (!s) return true;
      const mainMatch = String(f?.mainCode || '').toLowerCase().includes(s) || String(f?.name || '').toLowerCase().includes(s);
      const rollMatch = (f?.rolls || []).some(r => 
        String(r?.subCode || '').toLowerCase().includes(s) || String(r?.rollId || '').toLowerCase().includes(s) || String(r?.location || '').toLowerCase().includes(s)
      );
      return mainMatch || rollMatch;
    } catch (e) { return false; }
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-4 w-full">
            <Search className="text-slate-400" size={20}/>
            <input className="w-full bg-transparent outline-none font-medium text-slate-700" placeholder="Search Fabric, Roll Code, Auto ID, or Location..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <button onClick={handleFixOldIds} className="bg-amber-50 text-amber-600 px-4 py-2 rounded-lg font-bold shadow-sm flex items-center gap-2 hover:bg-amber-100 transition-colors border border-amber-200" title="Convert old 13-digit IDs to 8-digit">
               <Hash size={18}/> Fix Old IDs
            </button>
            <button onClick={handleCleanEmptyRolls} className="bg-red-50 text-red-600 px-4 py-2 rounded-lg font-bold shadow-sm flex items-center gap-2 hover:bg-red-100 transition-colors border border-red-200" title="Delete all 0-meter rolls">
               <Trash2 size={18}/> Clean Empty
            </button>
            <button onClick={handleExportInventory} className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold shadow-md flex items-center gap-2 hover:bg-blue-700 transition-colors">
               <FileSpreadsheet size={18}/> Export for Sales
            </button>
            <button onClick={() => setShowAddFabric(true)} className="bg-amber-500 text-white px-6 py-2 rounded-lg font-bold shadow-md">New Fabric</button>
          </div>
      </div>

      {showAddFabric && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white p-6 rounded-2xl shadow-2xl w-full max-w-md">
                <h3 className="text-xl font-bold mb-4">Add Fabric</h3>
                <div className="space-y-3">
                    <input className="w-full p-3 border rounded-xl" placeholder="Main Code" value={newFabricData.mainCode} onChange={e => setNewFabricData({...newFabricData, mainCode: e.target.value})} />
                    <input className="w-full p-3 border rounded-xl" placeholder="Name" value={newFabricData.name} onChange={e => setNewFabricData({...newFabricData, name: e.target.value})} />
                    <input className="w-full p-3 border rounded-xl" placeholder="Color" value={newFabricData.color} onChange={e => setNewFabricData({...newFabricData, color: e.target.value})} />
                    <select className="w-full p-3 border rounded-xl bg-white" value={newFabricData.supplier} onChange={e => setNewFabricData({...newFabricData, supplier: e.target.value})}>
                        <option value="">-- Select Supplier --</option>
                        {suppliers.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                    </select>
                    <input className="w-full p-3 border rounded-xl" type="number" placeholder="Sale Price" value={newFabricData.salePrice} onChange={e => setNewFabricData({...newFabricData, salePrice: e.target.value})} />
                    
                    <div className="grid grid-cols-2 gap-3">
                        <input className="w-full p-3 border rounded-xl" placeholder="Width (e.g. 150cm)" value={newFabricData.width} onChange={e => setNewFabricData({...newFabricData, width: e.target.value})} />
                        <input className="w-full p-3 border rounded-xl" placeholder="Link / URL" value={newFabricData.link} onChange={e => setNewFabricData({...newFabricData, link: e.target.value})} />
                    </div>

                    <div className="flex gap-2 mt-4"><button onClick={handleAddFabric} className="flex-1 bg-emerald-600 text-white py-3 rounded-xl font-bold">Save</button><button onClick={() => setShowAddFabric(false)} className="flex-1 bg-slate-100 py-3 rounded-xl font-bold">Cancel</button></div>
                </div>
            </div>
        </div>
      )}

      {editingFabric && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white p-6 rounded-2xl shadow-2xl w-full max-w-md">
                <h3 className="text-xl font-bold mb-4">Edit Fabric</h3>
                <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <input className="w-full p-3 border rounded-xl font-bold" placeholder="Main Code" value={editingFabric.mainCode || ''} onChange={e => setEditingFabric({...editingFabric, mainCode: e.target.value})} />
                        <select className="w-full p-3 border rounded-xl bg-white" value={editingFabric.supplier || ''} onChange={e => setEditingFabric({...editingFabric, supplier: e.target.value})}>
                            <option value="">-- Supplier --</option>
                            {suppliers.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                        </select>
                    </div>
                    <input className="w-full p-3 border rounded-xl" placeholder="Fabric Name" value={editingFabric.name || ''} onChange={e => setEditingFabric({...editingFabric, name: e.target.value})} />
                    <div className="grid grid-cols-2 gap-3">
                        <input className="w-full p-3 border rounded-xl" placeholder="Color" value={editingFabric.color || ''} onChange={e => setEditingFabric({...editingFabric, color: e.target.value})} />
                        <input className="w-full p-3 border rounded-xl" type="number" placeholder="Price" value={editingFabric.salePrice || ''} onChange={e => setEditingFabric({...editingFabric, salePrice: e.target.value})} />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                        <input className="w-full p-3 border rounded-xl" placeholder="Width (e.g. 150cm)" value={editingFabric.width || ''} onChange={e => setEditingFabric({...editingFabric, width: e.target.value})} />
                        <input className="w-full p-3 border rounded-xl" placeholder="Link / URL" value={editingFabric.link || ''} onChange={e => setEditingFabric({...editingFabric, link: e.target.value})} />
                    </div>

                    <div className="flex gap-2 mt-4"><button onClick={handleUpdateFabric} className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold">Update Fabric</button><button onClick={() => setEditingFabric(null)} className="flex-1 bg-slate-100 py-3 rounded-xl font-bold">Cancel</button></div>
                </div>
            </div>
        </div>
      )}

      <div className="space-y-4">
        {filtered.map(fabric => {
          const rawRolls = Array.isArray(fabric?.rolls) ? fabric.rolls : [];
          let rolls = rawRolls.filter(r => r && typeof r === 'object');

          // SMART ROLL FILTER
          const s = String(searchTerm || '').toLowerCase().trim();
          if (s) {
            const mainMatch = String(fabric?.mainCode || '').toLowerCase().includes(s) || String(fabric?.name || '').toLowerCase().includes(s);
            if (!mainMatch) {
              rolls = rolls.filter(r => 
                String(r?.subCode || '').toLowerCase().includes(s) || 
                String(r?.rollId || '').toLowerCase().includes(s) || 
                String(r?.location || '').toLowerCase().includes(s)
              );
            }
          }

          const totalMeters = rolls.reduce((s, r) => s + (parseFloat(r?.meters) || 0), 0);

          const rollSummary = rolls.reduce((acc, r) => {
             const code = r.subCode || 'No Code';
             acc[code] = (acc[code] || 0) + (parseFloat(r.meters) || 0);
             return acc;
          }, {});
          const breakdownString = Object.entries(rollSummary)
             .map(([code, meters]) => `${code} ${meters.toFixed(2)}m`)
             .join(', ');

          return (
            <div key={fabric?.id || Math.random()} className="bg-white border rounded-xl shadow-sm overflow-hidden">
              <div className="p-5 bg-slate-50 flex justify-between items-center border-b">
                <div>
                  <h3 className="font-bold text-lg text-slate-800"><HighlightText text={fabric?.mainCode} highlight={searchTerm}/> - {fabric?.name}</h3>
                  <p className="text-sm text-slate-500">
                    {totalMeters.toFixed(2)}m Total • {rolls.length} rolls • <span className="text-blue-500 font-bold">{fabric.supplier}</span>
                    {fabric.width && ` • Width: ${fabric.width}`}
                  </p>
                  
                  {fabric.link && (
                    <a href={fabric.link.startsWith('http') ? fabric.link : `https://${fabric.link}`} target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:text-blue-700 font-medium mt-1 inline-block bg-blue-50 px-2 py-1 rounded border border-blue-100">
                        🔗 View Link
                    </a>
                  )}

                  {breakdownString && (
                    <p className="text-xs font-bold text-blue-600 mt-2 uppercase tracking-wide">{breakdownString}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {rolls.length === 0 && (
                    <button 
                      onClick={() => handleDeleteFabric(fabric.id, rolls.length)} 
                      className="p-2 text-red-300 hover:text-red-600 transition-colors"
                      title="Delete Empty Fabric"
                    >
                      <Trash2 size={20}/>
                    </button>
                  )}
                  <button onClick={() => setEditingFabric(fabric)} className="p-2 text-slate-400 hover:text-blue-600"><Pencil size={20}/></button>
                  <button onClick={() => {setAddRollOpen(fabric.id); setEditRollMode(false); setCurrentRoll({ rollId: '', subCode: '', description: '', designCol: '', meters: '', location: '', price: '', dateAdded: new Date().toISOString().split('T')[0] });}} className="bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold shadow-sm">+ Roll</button>
                </div>
              </div>

              {addRollOpen === fabric.id && (
                <div className="p-6 bg-amber-50 border-b space-y-4 animate-in slide-in-from-top">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div><label className="text-[10px] font-bold text-slate-400 uppercase">Roll ID</label><input className="w-full p-3 border-2 rounded-xl bg-slate-100 font-mono text-slate-400 text-xs" value={currentRoll.rollId || '(Auto)'} readOnly /></div>
                    <div><label className="text-[10px] font-bold text-slate-400 uppercase">Date</label><input type="date" className="w-full p-3 border-2 rounded-xl bg-white font-bold" value={currentRoll.dateAdded} onChange={e => setCurrentRoll({...currentRoll, dateAdded: e.target.value})} /></div>
                    <div><label className="text-[10px] font-bold text-slate-400 uppercase">Roll Code</label><input className="w-full p-3 border-2 rounded-xl bg-white font-bold" value={currentRoll.subCode || ''} onChange={e => setCurrentRoll({...currentRoll, subCode: e.target.value})} /></div>
                    <div><label className="text-[10px] font-bold text-slate-400 uppercase">Meters</label><input type="number" className="w-full p-3 border-2 rounded-xl bg-white font-bold" value={currentRoll.meters || ''} onChange={e => setCurrentRoll({...currentRoll, meters: e.target.value})} /></div>
                    <div><label className="text-[10px] font-bold text-slate-400 uppercase">Loc</label><input className="w-full p-3 border-2 rounded-xl bg-white" value={currentRoll.location || ''} onChange={e => setCurrentRoll({...currentRoll, location: e.target.value})} /></div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                     <div><label className="text-[10px] font-bold text-slate-400 uppercase">Design / Details</label><input className="w-full p-3 border-2 rounded-xl bg-white" value={currentRoll.designCol || ''} onChange={e => setCurrentRoll({...currentRoll, designCol: e.target.value})} /></div>
                     <div><label className="text-[10px] font-bold text-slate-400 uppercase">Description</label><input className="w-full p-3 border-2 rounded-xl bg-white" value={currentRoll.description || ''} onChange={e => setCurrentRoll({...currentRoll, description: e.target.value})} /></div>
                  </div>
                  
                  <div className="flex gap-2">
                    <button onClick={() => handleSaveRoll(fabric.id)} className="bg-emerald-600 text-white px-8 py-3 rounded-xl font-bold">Save Roll</button>
                    <button onClick={() => setAddRollOpen(null)} className="bg-white border-2 px-8 py-3 rounded-xl font-bold text-slate-400">Cancel</button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-400 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="p-3 pl-6 text-left">Date</th>
                      <th className="p-3 text-left">Auto ID</th>
                      <th className="p-3 text-left">Code</th>
                      <th className="p-3 text-left">Loc</th>
                      <th className="p-3 text-left">Meters</th>
                      <th className="p-3 text-right pr-6">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rolls.map((roll, idx) => (
                      <tr key={roll?.rollId || idx} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 pl-6 text-slate-500 text-xs">{roll?.dateAdded || '-'}</td>
                        <td className="p-3 font-mono text-[10px] text-slate-400">{String(roll?.rollId || 'NO ID')}</td>
                        <td className="p-3 font-bold text-blue-600"><HighlightText text={roll?.subCode} highlight={searchTerm}/></td>
                        <td className="p-3 text-slate-500 font-bold">{String(roll?.location || '-')}</td>
                        <td className="p-3 font-bold text-slate-800">{(parseFloat(roll?.meters) || 0).toFixed(2)}m</td>
                        <td className="p-3 text-right pr-6 flex justify-end gap-3">
                          <button onClick={() => {setCurrentRoll(roll); setAddRollOpen(fabric.id); setEditRollMode(true);}} className="text-blue-400 hover:text-blue-600"><Pencil size={16}/></button>
                          <button onClick={() => handleDeleteRoll(fabric.id, roll.rollId)} className="text-red-200 hover:text-red-600"><Trash2 size={16}/></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// --- HELPER COMPONENT: SEARCHABLE DROPDOWN ---
const SearchableSelect = ({ options = [], value, onChange, placeholder, disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = React.useRef(null);

  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearch(''); // Reset search if clicked away
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selected = options.find(o => String(o.value) === String(value));
  const displayValue = isOpen ? search : (selected ? selected.label : '');

  const filtered = options.filter(o => 
    String(o.label).toLowerCase().includes(search.toLowerCase()) || 
    String(o.value).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div ref={wrapperRef} className="relative w-full">
      <div className="relative">
        <input 
          type="text" 
          className={`w-full border p-3 rounded-lg outline-none transition-all pr-10 ${disabled ? 'bg-slate-100 text-slate-400 cursor-not-allowed border-slate-200' : 'bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 border-slate-300 shadow-sm'}`}
          placeholder={placeholder}
          value={displayValue}
          disabled={disabled}
          onChange={e => {
            setSearch(e.target.value);
            setIsOpen(true);
            if (value) onChange(''); 
          }}
          onClick={() => { if(!disabled) setIsOpen(true); }}
        />
        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">▼</div>
      </div>
      
      {isOpen && !disabled && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-2xl max-h-60 overflow-y-auto">
          {filtered.length > 0 ? filtered.map(o => (
            <div 
              key={o.value} 
              className="p-3 hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0 text-sm text-slate-700 transition-colors"
              onClick={() => { 
                onChange(o.value); 
                setIsOpen(false); 
                setSearch(''); 
              }}
            >
              {o.label}
            </div>
          )) : (
            <div className="p-3 text-sm text-slate-400 italic">No results found</div>
          )}
        </div>
      )}
    </div>
  );
};

// --- SALES INVOICES ---
const SalesInvoices = ({ orders = [], customers = [], fabrics = [], dateRangeStart, dateRangeEnd, onBack }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewInvoice, setViewInvoice] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [newOrder, setNewOrder] = useState({ customer: '', invoiceNo: '', orderId: '', date: new Date().toISOString().split('T')[0], vatRate: 24, status: 'Pending', paymentStatus: 'Unpaid', isCOD: false, items: [] });
  
  const [item, setItem] = useState({ fabricCode: '', rollId: '', meters: '', pricePerMeter: '' });
  
  const selectedFabric = fabrics.find(f => String(f.mainCode) === String(item.fabricCode));
  // Build Roll ID options: filter by selected fabric if one is chosen, otherwise search ALL rolls
  const rollOptions = (item.fabricCode && selectedFabric ? [selectedFabric] : fabrics).flatMap(f =>
    (f.rolls || []).map(r => ({
      value: r.rollId,
      fabricCode: f.mainCode,
      label: `${r.rollId} | ${f.mainCode} | ${r.subCode || '-'} | ${r.rollColor || '-'} | ${(parseFloat(r.meters) || 0).toFixed(2)}m (${r.location || 'Loc?'})`
    }))
  );

  const handleRollSelect = (selectedRollId) => {
    if (!selectedRollId) {
      setItem({ ...item, rollId: '' });
      return;
    }
    const matched = rollOptions.find(o => String(o.value) === String(selectedRollId));
    setItem({
      ...item,
      rollId: selectedRollId,
      fabricCode: matched ? matched.fabricCode : item.fabricCode
    });
  };
  const fileInputRef = React.useRef(null);

  if (viewInvoice) return <InvoiceViewer invoice={viewInvoice} type="Sales" customers={customers} onBack={() => setViewInvoice(null)} />;

  const handleNewInvoice = () => { 
      setNewOrder({ 
          customer: '', invoiceNo: '', orderId: generateOrderId(), 
          date: new Date().toISOString().split('T')[0], vatRate: 24, status: 'Pending', paymentStatus: 'Unpaid', isCOD: false, items: [] 
      }); 
      setEditingId(null); 
      setShowAdd(true); 
  };

  const togglePayment = async (order) => {
    const nextPaymentStatus = order.paymentStatus === 'Paid' ? 'Unpaid' : 'Paid';
    await updateDoc(doc(db, "orders", order.id), { paymentStatus: nextPaymentStatus });
  };

  const toggleCOD = async (order) => {
    await updateDoc(doc(db, "orders", order.id), { isCOD: !order.isCOD });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws);

        const importedItems = data.map(row => {
          const getVal = (key) => row[key] || row[key.toLowerCase()] || row[key.toUpperCase()];
          
          const rollId = String(getVal('Roll ID') || getVal('ROLL ID') || '');
          const fabricCode = String(getVal('Fabric Code') || getVal('FABRIC CODE') || getVal('Fabric') || '');
          
          const meters = parseFloat(getVal('Meters') || getVal('METERS') || getVal('Qty') || 0);
          const price = parseFloat(getVal('Price') || getVal('PRICE') || 0);

          const dbFabric = fabrics.find(f => String(f.mainCode) === fabricCode);
          const dbRoll = dbFabric?.rolls?.find(r => String(r.rollId) === rollId);

          return {
            fabricCode: fabricCode,
            rollId: rollId,
            subCode: dbRoll ? dbRoll.subCode : String(getVal('Roll Code') || '-'),
            description: dbRoll ? dbRoll.description : String(getVal('Description') || '-'),
            designCol: dbRoll?.designCol || '',
            rollColor: dbRoll?.rollColor || '',
            meters: meters,
            pricePerMeter: price,
            totalPrice: meters * price
          };
        }).filter(i => i.meters > 0 && i.rollId); 

        if (importedItems.length > 0) {
          setNewOrder(prev => ({ ...prev, items: [...(prev.items || []), ...importedItems] }));
          alert(`Successfully imported ${importedItems.length} items to the invoice!`);
        } else {
          alert("No valid items found. Ensure 'Roll ID' and 'Meters' columns are filled.");
        }
      } catch (err) {
        console.error(err);
        alert("Error parsing Excel file.");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = null; 
  };

  const addItem = () => { 
    if (item.rollId && item.meters && item.pricePerMeter) { 
        const roll = selectedFabric?.rolls?.find(r => String(r.rollId) === String(item.rollId)); 
        if (!roll) return; 

        const total = parseFloat(item.meters) * parseFloat(item.pricePerMeter); 
        
        setNewOrder({ 
            ...newOrder, 
            items: [...(newOrder.items||[]), { 
                ...item, subCode: roll.subCode, description: roll.description,
                designCol: roll.designCol || '', rollColor: roll.rollColor || '', totalPrice: total 
            }] 
        }); 
        setItem({ fabricCode: '', rollId: '', meters: '', pricePerMeter: '' }); 
    } else {
        alert("Please complete all fabric fields (Fabric, Roll, Meters, Price) before adding.");
    }
  };

  const deductStock = async (orderItems) => { 
    let localFabrics = JSON.parse(JSON.stringify(fabrics));
    let modifiedFabricIds = new Set(); 

    for (const orderItem of orderItems) { 
        const fabricIndex = localFabrics.findIndex(f => String(f.mainCode) === String(orderItem.fabricCode)); 
        
        if(fabricIndex !== -1) { 
            const fabric = localFabrics[fabricIndex];
            
            fabric.rolls = fabric.rolls.map(r => { 
                if(String(r.rollId) === String(orderItem.rollId)) { 
                    const currentMeters = parseFloat(r.meters || 0);
                    const soldMeters = parseFloat(orderItem.meters || 0);
                    const newMeters = Math.max(0, currentMeters - soldMeters);
                    return { ...r, meters: newMeters }; 
                } 
                return r; 
            }); 
            
            modifiedFabricIds.add(fabric.id); 
        }
    }

    for (const fabricId of modifiedFabricIds) {
        const fabricToUpdate = localFabrics.find(f => f.id === fabricId);
        await updateDoc(doc(db, "fabrics", fabricId), { rolls: fabricToUpdate.rolls });
    }
  };

  // 1. ADD THIS NEW RESTORE FUNCTION
  const restoreStock = async (orderItems) => { 
    let localFabrics = JSON.parse(JSON.stringify(fabrics));
    let modifiedFabricIds = new Set(); 

    for (const orderItem of orderItems) { 
        const fabricIndex = localFabrics.findIndex(f => String(f.mainCode) === String(orderItem.fabricCode)); 
        
        if(fabricIndex !== -1) { 
            const fabric = localFabrics[fabricIndex];
            const rollIndex = fabric.rolls.findIndex(r => String(r.rollId) === String(orderItem.rollId));
            
            if (rollIndex !== -1) {
                // Roll exists: Add meters back
                const currentMeters = parseFloat(fabric.rolls[rollIndex].meters || 0);
                const restoredMeters = parseFloat(orderItem.meters || 0);
                fabric.rolls[rollIndex].meters = currentMeters + restoredMeters;
            } else {
                // Failsafe: Roll was deleted earlier. Recreate it.
                fabric.rolls.push({
                    rollId: orderItem.rollId,
                    subCode: orderItem.subCode || 'RESTORED',
                    description: orderItem.description || '',
                    designCol: orderItem.designCol || '',
                    rollColor: orderItem.rollColor || '',
                    location: 'Warehouse',
                    meters: parseFloat(orderItem.meters || 0),
                    price: parseFloat(orderItem.pricePerMeter || 0),
                    dateAdded: new Date().toISOString().split('T')[0]
                });
            }
            modifiedFabricIds.add(fabric.id); 
        }
    }

    for (const fabricId of modifiedFabricIds) {
        const fabricToUpdate = localFabrics.find(f => f.id === fabricId);
        await updateDoc(doc(db, "fabrics", fabricId), { rolls: fabricToUpdate.rolls });
    }
  };

  // 2. REPLACE YOUR EXISTING SAVE, UPDATE, AND DELETE FUNCTIONS WITH THESE:
  const saveOrder = async () => { 
    if(!newOrder.customer) return alert("Please select a customer.");

    const subtotal = (newOrder.items||[]).reduce((s, i) => s + (parseFloat(i.totalPrice)||0), 0); 
    const vat = subtotal * (newOrder.vatRate / 100); 
    const final = subtotal + vat; 
    
    // Notice the new lastEditedAt timestamp!
    const orderToSave = { 
        ...newOrder, 
        subtotal, 
        vatAmount: vat, 
        finalPrice: final, 
        paymentStatus: newOrder.paymentStatus || 'Unpaid',
        lastEditedAt: new Date().toISOString() 
    }; 
    
    if (editingId) { 
        const oldOrder = orders.find(o => o.id === editingId);
        
        // Restore old stock baseline first
        if (oldOrder.status === 'Completed') {
            await restoreStock(oldOrder.items);
        }
        
        // Deduct new stock quantities
        if (newOrder.status === 'Completed') {
            await deductStock(newOrder.items);
        }
        
        await updateDoc(doc(db, "orders", editingId), orderToSave); 
    } else { 
        if (newOrder.status === 'Completed') {
            await deductStock(newOrder.items); 
        }
        await addDoc(collection(db, "orders"), orderToSave); 
    } 
    setShowAdd(false); 
    setEditingId(null); 
    setNewOrder({ customer: '', invoiceNo: '', date: new Date().toISOString().split('T')[0], vatRate: 24, status: 'Pending', paymentStatus: 'Unpaid', isCOD: false, items: [] }); 
  };

  const updateStatus = async (id, newStatus) => { 
    const order = orders.find(o => o.id === id); 
    
    if (order.status !== 'Completed' && newStatus === 'Completed') {
        await deductStock(order.items); 
    } else if (order.status === 'Completed' && newStatus !== 'Completed') {
        // Automatically restore stock if you manually change from Completed to Pending/Cancelled
        await restoreStock(order.items);
    }
    
    await updateDoc(doc(db, "orders", id), { status: newStatus, lastEditedAt: new Date().toISOString() }); 
  };

  const deleteOrder = async (id) => { 
    if(confirm("Delete this invoice?")) {
        const order = orders.find(o => o.id === id);
        // If the invoice was finalized, restore the stock before deleting it forever
        if (order && order.status === 'Completed') {
            await restoreStock(order.items);
        }
        await deleteDoc(doc(db, "orders", id)); 
    }
  }

  const filteredOrders = (orders || []).filter(o => {
    const matchesDate = o.date >= dateRangeStart && o.date <= dateRangeEnd;
    const s = searchTerm.toLowerCase().trim();
    const matchesSearch = !s || 
      String(o.customer || '').toLowerCase().includes(s) ||
      String(o.invoiceNo || '').toLowerCase().includes(s) ||
      String(o.orderId || '').toLowerCase().includes(s);

    return matchesDate && matchesSearch;
  });

  const grandTotalSalesMeters = filteredOrders.reduce((total, order) => {
    const orderMeters = (order.items || []).reduce((sum, i) => sum + (parseFloat(i.meters) || 0), 0);
    return total + orderMeters;
  }, 0);

  return (
    <div className="space-y-6">
      <input type="file" accept=".xlsx, .xls, .csv" ref={fileInputRef} style={{display: 'none'}} onChange={handleFileUpload} />

      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
            <button onClick={onBack} className="bg-white border p-2 rounded-lg text-slate-500 hover:bg-slate-50"><ArrowLeft/></button>
            <div><h2 className="text-2xl font-bold text-slate-800">Sales Invoices</h2><p className="text-slate-500">Manage customer orders and billing</p></div>
        </div>
        <button onClick={handleNewInvoice} className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center gap-2"><Plus size={20}/> New Invoice</button>
      </div>

      {!showAdd && (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4">
            <Search className="text-slate-400" size={20}/>
            <input 
              className="w-full bg-transparent outline-none font-medium text-slate-700" 
              placeholder="Search invoices by Client Name, Invoice #, or Order ID..." 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)} 
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="text-xs font-bold text-slate-400 hover:text-slate-600 px-2 py-1 bg-slate-100 rounded-md">Clear</button>
            )}
        </div>
      )}

      {!showAdd && (
        <div className="bg-white p-4 rounded-xl border shadow-sm flex items-center justify-between">
          <span className="text-sm font-bold text-slate-500 uppercase tracking-wider">Total Volume (Filtered Invoices)</span>
          <span className="text-xl font-extrabold text-blue-600 bg-blue-50 px-4 py-1.5 rounded-lg border border-blue-100">
            {grandTotalSalesMeters.toFixed(2)} m
          </span>
        </div>
      )}

      {showAdd && (
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-blue-100 animate-in fade-in">
          <div className="flex justify-between items-center mb-6">
             <h3 className="font-bold text-xl text-slate-800">{editingId ? 'Edit Invoice' : 'New Invoice'}</h3>
             <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-600"><X/></button>
          </div>
          
          <div className="mb-4 bg-blue-50 p-3 rounded-lg flex items-center gap-2">
             <Hash size={16} className="text-blue-500"/> 
             <span className="text-sm font-bold text-blue-800">Internal Order ID:</span> 
             <span className="font-mono text-sm text-blue-600">{newOrder.orderId || 'Auto-generated on save'}</span>
          </div>

          <div className="grid grid-cols-6 gap-6 mb-8 items-end">
            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Customer</label>
              <SearchableSelect 
                options={(customers || []).map(c => ({ value: c.name, label: c.name }))}
                value={newOrder.customer}
                onChange={(val) => setNewOrder({ ...newOrder, customer: val })}
                placeholder="Search Customer..."
              />
            </div>
            <div><label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Invoice #</label><input className="w-full border border-slate-300 shadow-sm p-3 rounded-lg bg-white" value={newOrder.invoiceNo} onChange={e => setNewOrder({ ...newOrder, invoiceNo: e.target.value })} /></div>
            <div><label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Date</label><input type="date" className="w-full border border-slate-300 shadow-sm p-3 rounded-lg bg-white" value={newOrder.date} onChange={e => setNewOrder({ ...newOrder, date: e.target.value })} /></div>
            <div><label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Status</label><select className="w-full border border-slate-300 shadow-sm p-3 rounded-lg bg-white font-bold text-blue-800" value={newOrder.status} onChange={e => setNewOrder({ ...newOrder, status: e.target.value })}><option value="Pending">Pending</option><option value="Completed">Completed</option><option value="Cancelled">Cancelled</option></select></div>
            <div className="flex items-center gap-2 pb-3 pl-2">
              <input type="checkbox" id="isCOD" checked={newOrder.isCOD || false} onChange={e => setNewOrder({ ...newOrder, isCOD: e.target.checked })} className="w-6 h-6 cursor-pointer accent-blue-600 rounded" />
              <label htmlFor="isCOD" className="text-sm font-bold text-slate-700 cursor-pointer">COD</label>
            </div>
          </div>
          
          <div className="bg-blue-50 p-6 rounded-xl mb-6">
            <div className="flex justify-between items-center mb-4">
               <h4 className="font-bold text-blue-800 text-sm uppercase">Select Stock to Sell</h4>
               <button onClick={() => fileInputRef.current.click()} className="bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold shadow flex items-center gap-2 text-sm hover:bg-emerald-700 transition-colors">
                  <Upload size={16}/> Import from Excel
               </button>
            </div>
            
            <div className="flex gap-4 mb-4 items-end">
              <div className="flex-1">
                  <label className="text-[10px] font-bold text-blue-400 uppercase mb-1 block">Fabric Code</label>
                  <SearchableSelect 
                    options={fabrics.map(f => ({ value: f.mainCode, label: `${f.mainCode} - ${f.name}` }))}
                    value={item.fabricCode}
                    onChange={(val) => setItem({ ...item, fabricCode: val, rollId: '' })}
                    placeholder="Search Fabric..."
                  />
              </div>

              <div className="flex-1">
                  <label className="text-[10px] font-bold text-blue-400 uppercase mb-1 block">Roll ID</label>
                  <SearchableSelect 
                    options={rollOptions}
                    value={item.rollId}
                    onChange={handleRollSelect}
                    placeholder="Type Roll ID digits..."
                  />
              </div>

              <div className="w-24"><label className="text-[10px] font-bold text-blue-400 uppercase mb-1 block">Meters</label><input type="number" placeholder="Meters" className="border border-slate-300 shadow-sm p-3 rounded-lg w-full bg-white font-bold" value={item.meters} onChange={e => setItem({ ...item, meters: e.target.value })} /></div>
              <div className="w-28"><label className="text-[10px] font-bold text-blue-400 uppercase mb-1 block">Price/M (€)</label><input type="number" placeholder="Price" className="border border-slate-300 shadow-sm p-3 rounded-lg w-full bg-white font-bold" value={item.pricePerMeter} onChange={e => setItem({ ...item, pricePerMeter: e.target.value })} /></div>
              <button onClick={addItem} className="bg-blue-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 h-[50px]">Add</button>
            </div>

            {(newOrder.items||[]).length > 0 && (
                <div className="bg-white rounded-lg border overflow-hidden mt-6">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-slate-500"><tr><th className="text-left p-3">Item</th><th className="text-right p-3">Details</th><th className="text-right p-3">Total</th><th className="text-right p-3"></th></tr></thead>
                        <tbody>
                            {(newOrder.items||[]).map((i, idx) => (
                                <tr key={idx} className="border-t">
                                    <td className="p-3 font-medium text-slate-700">
                                        <span className="font-bold">{i.fabricCode}</span>
                                        <span className="text-slate-400 mx-2">|</span>
                                        <span className="text-blue-600">{i.subCode}</span>
                                        {i.rollColor && <span className="text-xs text-slate-400 ml-2">({i.rollColor})</span>}
                                    </td>
                                    <td className="p-3 text-right text-slate-500">{i.meters}m x €{i.pricePerMeter}</td>
                                    <td className="p-3 text-right font-bold text-slate-800">€{(parseFloat(i.totalPrice)||0).toFixed(2)}</td>
                                    <td className="p-3 text-right"><button onClick={() => setNewOrder({...newOrder, items: newOrder.items.filter((_, x) => x !== idx)})} className="text-red-400 hover:text-red-600"><Trash2 size={16}/></button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
          </div>
          <div className="flex justify-end gap-3"><button onClick={() => setShowAdd(false)} className="px-6 py-3 rounded-lg font-bold text-slate-500 hover:bg-slate-100">Cancel</button><button onClick={saveOrder} className="bg-blue-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg hover:bg-blue-700">Save Invoice</button></div>
        </div>
      )}

      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
            <tr>
              <th className="p-4 pl-6">Order ID</th>
              <th className="p-4">Invoice</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Date</th>
              <th className="p-4 text-right">Meters Sold</th>
              <th className="p-4 text-right">Total Price</th>
              <th className="p-4 text-center">Status</th>
              <th className="p-4 text-center">Payment</th>
              <th className="p-4 text-center">COD</th>
              <th className="p-4 text-right pr-6">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredOrders.map(order => {
              const invoiceMetersSum = (order.items || []).reduce((sum, item) => sum + (parseFloat(item.meters) || 0), 0);

              return (
                <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 pl-6 font-mono text-xs text-slate-500">{order.orderId || '-'}</td>
                  <td className="p-4 font-bold text-slate-800">{order.invoiceNo}</td>
                  <td className="p-4 font-bold text-slate-800">{order.customer}</td>
                  <td className="p-4 text-slate-500">{formatGreekDate(order.date)}</td>
                  <td className="p-4 text-right font-mono font-bold text-blue-600">
                    {invoiceMetersSum.toFixed(2)} m
                  </td>
                  <td className="p-4 text-right font-bold text-slate-800">€{(parseFloat(order.finalPrice)||0).toFixed(2)}</td>
                  <td className="p-4 text-center">
                      {order.status === 'Completed' ? (
                          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">Completed</span>
                      ) : (
                          <select 
                              value={order.status} 
                              onChange={(e) => updateStatus(order.id, e.target.value)}
                              className={`px-2 py-1 rounded text-xs font-bold border ${order.status === 'Cancelled' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}
                          >
                              <option value="Pending">Pending</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                          </select>
                      )}
                  </td>
                  <td className="p-4 text-center">
                    <button 
                      onClick={() => togglePayment(order)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                        order.paymentStatus === 'Paid' 
                          ? 'bg-blue-600 text-white shadow-sm' 
                          : 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                      }`}
                    >
                      {order.paymentStatus || 'Unpaid'}
                    </button>
                  </td>
                  <td className="p-4 text-center">
                    <input 
                      type="checkbox" 
                      checked={order.isCOD || false} 
                      onChange={() => toggleCOD(order)} 
                      className="w-5 h-5 cursor-pointer accent-blue-600 rounded" 
                      title="Toggle Cash on Delivery"
                    />
                  </td>
                  <td className="p-4 text-right pr-6 flex justify-end gap-3">
                    <button onClick={() => setViewInvoice(order)} className="text-blue-500 hover:text-blue-700" title="View"><Eye size={18}/></button>
                    <button onClick={() => { setNewOrder(order); setEditingId(order.id); setShowAdd(true); }} className="text-slate-400 hover:text-blue-600"><Pencil size={18}/></button>
                    <button onClick={() => deleteOrder(order.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={18}/></button>
                  </td>
                </tr>
              );
            })}
            {filteredOrders.length === 0 && (
              <tr>
                <td colSpan="10" className="p-8 text-center text-slate-400 italic">No invoices found matching your search.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// --- CUSTOMER ORDERS (WITH REAL-TIME AVAILABILITY RADAR & PRE-ORDERS) ---
const CustomerOrders = ({ orders, customers, fabrics, onBack }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewOrder, setViewOrder] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [newOrder, setNewOrder] = useState({ 
    customer: '', 
    orderId: '', 
    date: new Date().toISOString().split('T')[0], 
    notes: '',
    items: [] 
  });
  
  const [item, setItem] = useState({ fabricCode: '', rollId: '', requestedMeters: '', status: 'Pending' });
  const selectedFabric = fabrics.find(f => String(f.mainCode) === String(item.fabricCode));

  // NEW PRE-ORDER STATES
  const [isPreorderMode, setIsPreorderMode] = useState(false);
  const [customItem, setCustomItem] = useState({ fabricCode: '', details: '', requestedMeters: '' });

  if (viewOrder) return <OrderViewer order={viewOrder} customers={customers} onBack={() => setViewOrder(null)} />;

  // --- REAL-TIME AVAILABILITY CALCULATOR ---
  const getRollAvailability = (rollId) => {
    if (!rollId) return { physical: 0, reserved: 0, available: 0 };

    // 1. Get total physical stock on the roll from Inventory
    const fabric = fabrics.find(f => (f.rolls || []).some(r => r.rollId === rollId));
    const roll = fabric?.rolls?.find(r => r.rollId === rollId);
    const physical = parseFloat(roll?.meters || 0);

    // 2. Sum up reserved stock from other PENDING Customer Orders
    let reserved = 0;
    orders.forEach(o => {
      if (o.overallStatus !== 'Completed' && o.id !== editingId) {
        (o.items || []).forEach(i => {
          // EXPLICITLY ignore Fulfilled and Unavailable items
          if (i.rollId === rollId && i.status !== 'Unavailable' && i.status !== 'Fulfilled') {
            reserved += parseFloat(i.requestedMeters || 0);
          }
        });
      }
    });

    // 3. Add any items already drafted in the new order you are currently typing
    (newOrder.items || []).forEach(i => {
      if (i.rollId === rollId && i.status !== 'Unavailable') {
        reserved += parseFloat(i.requestedMeters || 0);
      }
    });

    return { physical, reserved, available: physical - reserved };
  };

  const addItem = () => {
    if (item.fabricCode && item.rollId && item.requestedMeters) {
      const roll = selectedFabric?.rolls?.find(r => String(r.rollId) === String(item.rollId)); 
      
      setNewOrder({
        ...newOrder,
        items: [...(newOrder.items || []), { 
            ...item, 
            subCode: roll ? roll.subCode : '', 
            rollColor: roll ? roll.rollColor : '' 
        }]
      });
      setItem({ fabricCode: '', rollId: '', requestedMeters: '', status: 'Pending' });
    } else {
        alert("Please select a fabric, roll, and meters.");
    }
  };

  const addPreorderItem = () => {
    if (customItem.fabricCode && customItem.requestedMeters) {
      setNewOrder({
        ...newOrder,
        items: [...(newOrder.items || []), { 
            fabricCode: customItem.fabricCode, 
            rollId: `PRE-${Date.now()}`, 
            subCode: 'PRE-ORDER', 
            rollColor: customItem.details,
            requestedMeters: customItem.requestedMeters,
            status: 'Pending',
            isPreorder: true 
        }]
      });
      setCustomItem({ fabricCode: '', details: '', requestedMeters: '' });
    } else {
        alert("Please enter a Fabric Code and Meters for the pre-order.");
    }
  };

  const toggleItemStatus = (idx) => {
    const statuses = ['Pending', 'Fulfilled', 'Unavailable'];
    const currentItems = [...newOrder.items];
    const currentStatusIdx = statuses.indexOf(currentItems[idx].status);
    const nextStatus = statuses[(currentStatusIdx + 1) % statuses.length];
    
    currentItems[idx].status = nextStatus;

    // Automatically release the physical stock reservation if the item is fulfilled
    if (nextStatus === 'Fulfilled') {
      currentItems[idx].rollId = ''; 
    } 
    // If it gets changed back to Pending, you might want to re-reserve it later, 
    // but for now, wiping the rollId completely solves the immediate warehouse conflict.

    setNewOrder({ ...newOrder, items: currentItems });
  };

  const calculateOverallStatus = (items) => {
    if (!items || items.length === 0) return 'Empty';
    const fulfilled = items.filter(i => i.status === 'Fulfilled').length;
    const unavailable = items.filter(i => i.status === 'Unavailable').length;
    const pending = items.filter(i => i.status === 'Pending').length;

    if (pending === items.length) return 'Pending';
    if (fulfilled + unavailable === items.length) return 'Completed';
    return 'Partial';
  };

  const saveOrder = async () => {
    if (!newOrder.customer) return alert("Please select a customer.");
    
    const overallStatus = calculateOverallStatus(newOrder.items);
    const orderToSave = { ...newOrder, overallStatus };
    
    if (editingId) {
      await updateDoc(doc(db, "customer_orders", editingId), orderToSave);
    } else {
      orderToSave.orderId = `REQ-${Date.now().toString().slice(-6)}`;
      await addDoc(collection(db, "customer_orders"), orderToSave);
    }
    
    setShowAdd(false);
    setEditingId(null);
    setNewOrder({ customer: '', orderId: '', date: new Date().toISOString().split('T')[0], notes: '', items: [] });
  };

  const deleteOrder = async (id) => { 
    if(confirm("Delete this order request?")) await deleteDoc(doc(db, "customer_orders", id)); 
  }

  const filteredOrders = (orders || []).filter(o => {
    const s = searchTerm.toLowerCase().trim();
    return !s || String(o.customer || '').toLowerCase().includes(s) || String(o.orderId || '').toLowerCase().includes(s);
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
            <button onClick={onBack} className="bg-white border p-2 rounded-lg text-slate-500 hover:bg-slate-50"><ArrowLeft/></button>
            <div><h2 className="text-2xl font-bold text-slate-800">Customer Orders</h2><p className="text-slate-500">Track requested fabrics & fulfillment</p></div>
        </div>
        <button onClick={() => { setShowAdd(true); setEditingId(null); setNewOrder({ customer: '', orderId: '', date: new Date().toISOString().split('T')[0], notes: '', items: [] }); }} className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all flex items-center gap-2">
          <Plus size={20}/> New Order
        </button>
      </div>

      {!showAdd && (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4">
            <Search className="text-slate-400" size={20}/>
            <input className="w-full bg-transparent outline-none font-medium text-slate-700" placeholder="Search by Client Name or Order ID..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>
      )}

      {showAdd && (
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-indigo-100 animate-in fade-in">
          <div className="flex justify-between items-center mb-6">
             <h3 className="font-bold text-xl text-slate-800">{editingId ? 'Edit Order' : 'New Order Request'}</h3>
             <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-600"><X/></button>
          </div>

          <div className="grid grid-cols-4 gap-6 mb-8">
            <div className="col-span-2">
              <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Customer</label>
              <SearchableSelect 
                options={(customers || []).map(c => ({ value: c.name, label: c.name }))}
                value={newOrder.customer}
                onChange={(val) => setNewOrder({ ...newOrder, customer: val })}
                placeholder="Search Customer..."
              />
            </div>
            <div><label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Date</label><input type="date" className="w-full border border-slate-300 p-3 rounded-lg bg-white" value={newOrder.date} onChange={e => setNewOrder({ ...newOrder, date: e.target.value })} /></div>
            <div><label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Notes</label><input type="text" className="w-full border border-slate-300 p-3 rounded-lg bg-white" placeholder="e.g. Urgent" value={newOrder.notes} onChange={e => setNewOrder({ ...newOrder, notes: e.target.value })} /></div>
          </div>
          
          <div className="bg-indigo-50 p-6 rounded-xl mb-6 border border-indigo-100">
            <div className="flex justify-between items-center mb-4">
               <h4 className="font-bold text-indigo-800 text-sm uppercase">Requested Fabrics</h4>
               
               {/* PRE-ORDER TOGGLE */}
               <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-indigo-100 shadow-sm cursor-pointer" onClick={() => setIsPreorderMode(!isPreorderMode)}>
                 <span className={`text-xs font-bold ${!isPreorderMode ? 'text-indigo-600' : 'text-slate-400'}`}>From Stock</span>
                 <button 
                   className={`w-10 h-5 rounded-full relative transition-colors ${isPreorderMode ? 'bg-amber-500' : 'bg-indigo-600'}`}
                 >
                   <div className={`w-3.5 h-3.5 bg-white rounded-full absolute top-0.5 transition-transform ${isPreorderMode ? 'translate-x-5' : 'translate-x-1'}`}></div>
                 </button>
                 <span className={`text-xs font-bold ${isPreorderMode ? 'text-amber-600' : 'text-slate-400'}`}>Pre-order (Not in WH)</span>
               </div>
            </div>
            
            {/* CONDITIONAL RENDER: PRE-ORDER VS IN-STOCK */}
            {isPreorderMode ? (
              <div className="flex gap-4 mb-6 items-end bg-amber-50/50 p-4 rounded-lg border border-amber-100">
                <div className="flex-1">
                    <label className="text-[10px] font-bold text-amber-600 uppercase mb-1 block">Custom Fabric Code</label>
                    <input className="w-full border border-amber-200 p-3 rounded-lg bg-white font-bold text-amber-900 focus:ring-2 focus:ring-amber-200 outline-none" placeholder="e.g. NEW-LINEN-01" value={customItem.fabricCode} onChange={e => setCustomItem({ ...customItem, fabricCode: e.target.value })} />
                </div>
                <div className="flex-1">
                    <label className="text-[10px] font-bold text-amber-600 uppercase mb-1 block">Color / Details</label>
                    <input className="w-full border border-amber-200 p-3 rounded-lg bg-white focus:ring-2 focus:ring-amber-200 outline-none" placeholder="e.g. Navy Blue" value={customItem.details} onChange={e => setCustomItem({ ...customItem, details: e.target.value })} />
                </div>
                <div className="w-32">
                    <label className="text-[10px] font-bold text-amber-600 uppercase mb-1 block">Meters</label>
                    <input type="number" className="w-full border border-amber-200 p-3 rounded-lg bg-white font-bold" placeholder="Qty" value={customItem.requestedMeters} onChange={e => setCustomItem({ ...customItem, requestedMeters: e.target.value })} />
                </div>
                <button onClick={addPreorderItem} className="bg-amber-500 text-white px-8 py-3 rounded-lg font-bold shadow hover:bg-amber-600 h-[50px]">Add</button>
              </div>
            ) : (
              <div className="flex gap-4 mb-6 items-end">
                <div className="flex-1">
                    <label className="text-[10px] font-bold text-indigo-400 uppercase mb-1 block">Fabric Code</label>
                    <SearchableSelect 
                      options={fabrics.map(f => ({ value: f.mainCode, label: `${f.mainCode} - ${f.name}` }))}
                      value={item.fabricCode}
                      onChange={(val) => setItem({ ...item, fabricCode: val, rollId: '' })}
                      placeholder="Select Fabric..."
                    />
                </div>

                <div className="flex-1">
                    <label className="text-[10px] font-bold text-indigo-400 uppercase mb-1 block">Roll ID / Color</label>
                    <SearchableSelect 
                      options={(selectedFabric?.rolls || []).map(r => { 
                        const avail = getRollAvailability(r.rollId);
                        let labelStr = `${r.subCode} | ${r.rollColor || '-'} | Total: ${avail.physical.toFixed(2)}m`;
                        
                        if (avail.reserved > 0) {
                            labelStr += ` (⚠️ Reserved: ${avail.reserved.toFixed(2)}m | Avail: ${avail.available.toFixed(2)}m)`;
                        }
                        
                        return { value: r.rollId, label: labelStr };
                      })}
                      value={item.rollId}
                      onChange={(val) => setItem({ ...item, rollId: val })}
                      placeholder="Select Color/Roll..."
                      disabled={!item.fabricCode}
                    />
                </div>

                {(() => {
                    const currentAvail = getRollAvailability(item.rollId);
                    const requested = parseFloat(item.requestedMeters || 0);
                    const isExceeding = item.rollId && requested > currentAvail.available;
                    const isPartiallyReserved = item.rollId && currentAvail.reserved > 0 && !isExceeding;
                    
                    let inputClasses = "border p-3 rounded-lg w-full font-bold transition-colors ";
                    if (isExceeding) {
                        inputClasses += "border-red-500 text-red-700 bg-red-50"; 
                    } else if (isPartiallyReserved && requested > 0) {
                        inputClasses += "border-amber-400 text-amber-800 bg-amber-50"; 
                    } else if (item.rollId && requested > 0) {
                        inputClasses += "border-emerald-400 text-emerald-800 bg-emerald-50"; 
                    } else {
                        inputClasses += "border-slate-300 bg-white text-slate-800"; 
                    }

                    return (
                        <div className="w-32 relative">
                            <label className="text-[10px] font-bold text-indigo-400 uppercase mb-1 block">Meters</label>
                            <input 
                                type="number" 
                                placeholder="Qty" 
                                className={inputClasses}
                                value={item.requestedMeters} 
                                onChange={e => setItem({ ...item, requestedMeters: e.target.value })} 
                            />
                            {isExceeding && (
                                <span className="text-[10px] text-red-600 font-bold absolute -bottom-5 left-0 whitespace-nowrap">
                                    Only {currentAvail.available.toFixed(1)}m free
                                </span>
                            )}
                        </div>
                    );
                })()}

                <button onClick={addItem} className="bg-indigo-600 text-white px-8 py-3 rounded-lg font-bold shadow hover:bg-indigo-700 h-[50px]">Add</button>
              </div>
            )}

            {(newOrder.items || []).length > 0 && (
                <div className="bg-white rounded-lg border overflow-hidden">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-slate-500"><tr><th className="text-left p-3 pl-4">Fabric</th><th className="text-left p-3">Roll/Color</th><th className="text-right p-3">Meters Req.</th><th className="text-center p-3">Item Status</th><th className="text-right p-3 pr-4"></th></tr></thead>
                        <tbody>
                            {(newOrder.items || []).map((i, idx) => (
                                <tr key={idx} className="border-t">
                                    <td className="p-3 pl-4 font-bold text-slate-700">{i.fabricCode}</td>
                                    <td className="p-3 text-slate-600 font-medium">
                                        <span className={i.isPreorder ? "text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded" : "text-blue-600"}>{i.subCode}</span>
                                        {i.rollColor && <span className="ml-2 text-slate-400">({i.rollColor})</span>}
                                    </td>
                                    <td className="p-3 text-right font-mono font-bold text-slate-600">{i.requestedMeters}m</td>
                                    <td className="p-3 text-center">
                                      <button 
                                        onClick={() => toggleItemStatus(idx)}
                                        className={`px-3 py-1 rounded-full text-xs font-bold transition-colors border ${
                                          i.status === 'Fulfilled' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                          i.status === 'Unavailable' ? 'bg-red-50 text-red-700 border-red-200' :
                                          'bg-amber-50 text-amber-700 border-amber-200'
                                        }`}
                                      >
                                        {i.status || 'Pending'}
                                      </button>
                                    </td>
                                    <td className="p-3 text-right pr-4"><button onClick={() => setNewOrder({...newOrder, items: newOrder.items.filter((_, x) => x !== idx)})} className="text-red-400 hover:text-red-600"><Trash2 size={16}/></button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
          </div>
          <div className="flex justify-between items-center">
             <div className="text-sm text-slate-500"><strong>Overall Status:</strong> {calculateOverallStatus(newOrder.items)}</div>
             <div className="flex gap-3"><button onClick={() => setShowAdd(false)} className="px-6 py-3 rounded-lg font-bold text-slate-500 hover:bg-slate-100">Cancel</button><button onClick={saveOrder} className="bg-indigo-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg hover:bg-indigo-700">Save Order</button></div>
          </div>
        </div>
      )}

      {/* LIST VIEW */}
      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
            <tr>
              <th className="p-4 pl-6">Order ID</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Date</th>
              <th className="p-4 text-center">Items</th>
              <th className="p-4 text-center">Status</th>
              <th className="p-4 text-right pr-6">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredOrders.map(order => {
              const status = calculateOverallStatus(order.items);
              return (
                <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 pl-6 font-mono text-xs text-slate-500">{order.orderId}</td>
                  <td className="p-4 font-bold text-slate-800">{order.customer}</td>
                  <td className="p-4 text-slate-500">{formatGreekDate(order.date)}</td>
                  <td className="p-4 text-center"><span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-bold">{(order.items || []).length}</span></td>
                  <td className="p-4 text-center">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                          status === 'Completed' ? 'bg-emerald-100 text-emerald-700' :
                          status === 'Partial' ? 'bg-indigo-100 text-indigo-700' :
                          'bg-amber-100 text-amber-700'
                      }`}>
                        {status}
                      </span>
                  </td>
                  <td className="p-4 text-right pr-6 flex justify-end gap-3">
                    <button onClick={() => setViewOrder(order)} className="text-blue-500 hover:text-blue-700" title="View PDF"><Eye size={18}/></button>
                    <button onClick={() => { setNewOrder(order); setEditingId(order.id); setShowAdd(true); }} className="text-slate-400 hover:text-indigo-600"><Pencil size={18}/></button>
                    <button onClick={() => deleteOrder(order.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={18}/></button>
                  </td>
                </tr>
              );
            })}
            {filteredOrders.length === 0 && <tr><td colSpan="6" className="p-8 text-center text-slate-400 italic">No orders found.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};
// --- PURCHASES ---
const Purchases = ({ purchases, suppliers, fabrics, dateRangeStart, dateRangeEnd, onBack }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewInvoice, setViewInvoice] = useState(null);
  const [newPurchase, setNewPurchase] = useState({ supplier: '', invoiceNo: '', date: new Date().toISOString().split('T')[0], vatRate: 24, items: [] });
  
  const [item, setItem] = useState({ 
    fabricCode: '', rollCode: '', description: '', designCol: '', rollColor: '', quality: '', qualityNo: '', netKgr: '', width: '', meters: '', pricePerMeter: '' 
  });

  const fileInputRef = React.useRef(null);

  if (viewInvoice) return <InvoiceViewer invoice={viewInvoice} type="Purchase" onBack={() => setViewInvoice(null)} />;

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsName = wb.SheetNames[0];
        const ws = wb.Sheets[wsName];
        const data = XLSX.utils.sheet_to_json(ws);

        const importedItems = data.map(row => {
            const getVal = (key) => {
                const val = row[key] || row[key.toLowerCase()] || row[key.toUpperCase()];
                return val === undefined || val === null ? '' : val;
            };
            
            let rawCode = getVal('FABRIC') || getVal('Fabric Code') || getVal('Main Code');
            const safeFabricCode = rawCode ? String(rawCode).trim() : 'UNKNOWN';

            let rawRoll = getVal('ROLLCODE') || getVal('Roll Code') || getVal('Sub Code');
            const safeRollCode = rawRoll ? String(rawRoll).trim() : 'NEW';

            const meters = parseFloat(getVal('METERS') || getVal('Meters') || getVal('Qty') || 0);
            const price = parseFloat(getVal('PRICE') || getVal('Price') || 0);
            
            let rawDate = getVal('DATE') || getVal('Date');
            let finalDate = new Date().toISOString().split('T')[0]; 
            
            if (rawDate) {
                if (typeof rawDate === 'number') {
                    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
                    excelEpoch.setUTCDate(excelEpoch.getUTCDate() + rawDate);
                    finalDate = excelEpoch.toISOString().split('T')[0];
                } else {
                    finalDate = String(rawDate).trim();
                    if (finalDate.includes('/')) {
                        const parts = finalDate.split('/');
                        if(parts.length === 3 && parts[2].length === 4) {
                            finalDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                        }
                    }
                }
            }

            return {
                fabricCode: safeFabricCode,
                subCode: safeRollCode, 
                description: String(getVal('DESCRIPTION') || getVal('Description') || ''),
                designCol: String(getVal('DESIGN') || getVal('Design') || ''),
                rollColor: String(getVal('COLOR') || getVal('Color') || ''),
                quality: String(getVal('QUALITY') || getVal('Quality') || ''),
                qualityNo: String(getVal('Quality No') || ''),
                netKgr: String(getVal('Kgr') || ''),
                width: String(getVal('WIDTH') || getVal('Width') || ''),
                location: String(getVal('LOC') || getVal('Location') || 'Warehouse'),
                dateAdded: finalDate, 
                meters: meters,
                pricePerMeter: price,
                totalPrice: meters * price
            };
        }).filter(i => i.meters > 0);

        if(importedItems.length > 0) {
            setNewPurchase(prev => ({ ...prev, items: [...(prev.items || []), ...importedItems] }));
            setShowAdd(true);
            alert(`Successfully imported ${importedItems.length} items!`);
        } else {
            alert("No valid items found. Please check Excel headers.");
        }
      } catch (err) {
        console.error(err);
        alert("Error reading file.");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = null; 
  };

  const addItem = () => { 
    if(item.fabricCode && item.meters && item.pricePerMeter) { 
      const total = parseFloat(item.meters) * parseFloat(item.pricePerMeter); 
      setNewPurchase({
        ...newPurchase, 
        items: [...(newPurchase.items || []), { ...item, subCode: item.rollCode, totalPrice: total }] 
      }); 
      setItem({ fabricCode: '', rollCode: '', description: '', designCol: '', rollColor: '', quality: '', qualityNo: '', netKgr: '', width: '', meters: '', pricePerMeter: '' }); 
    }
  };

  const savePurchase = async () => {
    const subtotal = (newPurchase.items || []).reduce((s, i) => s + (parseFloat(i.totalPrice) || 0), 0);
    const vatRate = parseFloat(newPurchase.vatRate) || 0;
    const vat = subtotal * (vatRate / 100);
    const final = subtotal + vat;
    
    const finalItems = (newPurchase.items || []).map(i => ({
        ...i, 
        meters: parseFloat(i.meters) || 0, 
        pricePerMeter: parseFloat(i.pricePerMeter) || 0, 
        totalPrice: parseFloat(i.totalPrice) || 0
    }));

    const purchaseData = { ...newPurchase, subtotal, vatAmount: vat, finalPrice: final, items: finalItems };
    
    if(editingId) { 
      await updateDoc(doc(db, "purchases", editingId), purchaseData); 
    } else { 
      await addDoc(collection(db, "purchases"), purchaseData);
      
      const rollsByFabric = {};
      finalItems.forEach(purchasedItem => { 
        const code = purchasedItem.fabricCode; 
        if (!rollsByFabric[code]) rollsByFabric[code] = []; 
        rollsByFabric[code].push({ 
          rollId: Date.now() + Math.random(), 
          subCode: purchasedItem.subCode || 'NEW', 
          description: purchasedItem.description || '', 
          designCol: purchasedItem.designCol || '',
          rollColor: purchasedItem.rollColor || '',
          quality: purchasedItem.quality || '',
          qualityNo: purchasedItem.qualityNo || '',
          netKgr: purchasedItem.netKgr || '',
          width: purchasedItem.width || '',
          meters: parseFloat(purchasedItem.meters) || 0, 
          price: parseFloat(purchasedItem.pricePerMeter) || 0, 
          location: purchasedItem.location || 'Warehouse', 
          dateAdded: purchasedItem.dateAdded || new Date().toISOString().split('T')[0] 
        }); 
      });
      
      for (const [code, newRolls] of Object.entries(rollsByFabric)) { 
        const existingFabric = (fabrics || []).find(f => String(f.mainCode) === String(code)); 
        
        if (existingFabric) { 
          await updateDoc(doc(db, "fabrics", existingFabric.id), { rolls: [...(existingFabric.rolls || []), ...newRolls] }); 
        } else { 
          await addDoc(collection(db, "fabrics"), { mainCode: code, name: "New from Purchase", color: "Assorted", rolls: newRolls }); 
        }
      }
    }
    setShowAdd(false); setEditingId(null); setNewPurchase({ supplier: '', invoiceNo: '', date: new Date().toISOString().split('T')[0], vatRate: 24, items: [] });
  };

  const handleDelete = async (id) => { if(confirm("Delete this purchase?")) await deleteDoc(doc(db, "purchases", id)); }

  const filteredPurchasesList = (purchases || []).filter(p => p.date >= dateRangeStart && p.date <= dateRangeEnd);

  const grandTotalPurchasedMeters = filteredPurchasesList.reduce((total, purchase) => {
    const purchaseMeters = (purchase.items || []).reduce((sum, i) => sum + (parseFloat(i.meters) || 0), 0);
    return total + purchaseMeters;
  }, 0);

  return (
    <div className="space-y-6">
       <input type="file" accept=".xlsx, .xls, .csv" ref={fileInputRef} style={{display: 'none'}} onChange={handleFileUpload} />

       <div className="flex justify-between items-center">
          <div className="flex items-center gap-4">
              <button onClick={onBack} className="bg-white border p-2 rounded-lg text-slate-500 hover:bg-slate-50"><ArrowLeft/></button>
              <div><h2 className="text-2xl font-bold text-slate-800">Purchases</h2><p className="text-slate-500">Track incoming stock and costs</p></div>
          </div>
          <div className="flex gap-2">
             <button onClick={() => fileInputRef.current.click()} className="bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center gap-2">
                <Upload size={20}/> Import Excel
             </button>
             <button onClick={() => setShowAdd(true)} className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all flex items-center gap-2">
                <Plus size={20}/> New Purchase
             </button>
          </div>
       </div>

       {!showAdd && (
         <div className="bg-white p-4 rounded-xl border shadow-sm flex items-center justify-between">
           <span className="text-sm font-bold text-slate-500 uppercase tracking-wider">Total Volume (Filtered Invoices)</span>
           <span className="text-xl font-extrabold text-emerald-600 bg-emerald-50 px-4 py-1.5 rounded-lg border border-emerald-100">
             {grandTotalPurchasedMeters.toFixed(2)} m
           </span>
         </div>
       )}

       {showAdd && (
         <div className="bg-white p-8 rounded-2xl shadow-xl border border-emerald-100 animate-in fade-in">
             <h3 className="font-bold text-lg mb-6 text-slate-800">{editingId ? 'Edit Purchase' : 'New Purchase Invoice'}</h3>
             
             <div className="grid grid-cols-4 gap-6 mb-6">
               <div><label className="text-xs font-bold text-slate-400 uppercase">Supplier</label><select className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newPurchase.supplier || ''} onChange={e => setNewPurchase({...newPurchase, supplier: e.target.value})}><option value="">Select</option>{(suppliers || []).map(s => <option key={s.id} value={s.name}>{s.name}</option>)}</select></div>
               <div><label className="text-xs font-bold text-slate-400 uppercase">Invoice #</label><input className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newPurchase.invoiceNo || ''} onChange={e => setNewPurchase({...newPurchase, invoiceNo: e.target.value})} /></div>
               <div><label className="text-xs font-bold text-slate-400 uppercase">Date</label><input type="date" className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newPurchase.date || ''} onChange={e => setNewPurchase({...newPurchase, date: e.target.value})} /></div>
               <div><label className="text-xs font-bold text-slate-400 uppercase">VAT %</label><input type="number" className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newPurchase.vatRate || 0} onChange={e => setNewPurchase({...newPurchase, vatRate: e.target.value})} /></div>
             </div>

             <div className="bg-emerald-50 p-4 rounded-xl mb-6">
                <h4 className="font-bold text-emerald-800 mb-4 text-sm uppercase">Add Items / Rolls</h4>
                
                <div className="grid grid-cols-12 gap-3 mb-3">
                   <div className="col-span-3">
                      <label className="text-[10px] font-bold text-emerald-700 uppercase">Fabric Code</label>
                      <input className="w-full border p-2 rounded bg-white text-sm" list="fabric-options-purchases" value={item.fabricCode || ''} onChange={e => setItem({...item, fabricCode: e.target.value})} placeholder="Main Code"/>
                      <datalist id="fabric-options-purchases">{(fabrics || []).map(f => <option key={f.id} value={f.mainCode} />)}</datalist>
                   </div>
                   <div className="col-span-3">
                      <label className="text-[10px] font-bold text-emerald-700 uppercase">Roll Code</label>
                      <input className="w-full border p-2 rounded bg-white text-sm" placeholder="Roll Code" value={item.rollCode || ''} onChange={e => setItem({...item, rollCode: e.target.value})} />
                   </div>
                   <div className="col-span-6">
                      <label className="text-[10px] font-bold text-emerald-700 uppercase">Description</label>
                      <input className="w-full border p-2 rounded bg-white text-sm" placeholder="Description" value={item.description || ''} onChange={e => setItem({...item, description: e.target.value})} /> 
                   </div>
                </div>

                <div className="grid grid-cols-10 gap-3 mb-3">
                   <div className="col-span-2"><label className="text-[10px] font-bold text-emerald-700 uppercase">Design/Col</label><input className="w-full border p-2 rounded bg-white text-sm" value={item.designCol || ''} onChange={e => setItem({...item, designCol: e.target.value})} /></div>
                   <div className="col-span-2"><label className="text-[10px] font-bold text-emerald-700 uppercase">Color</label><input className="w-full border p-2 rounded bg-white text-sm" value={item.rollColor || ''} onChange={e => setItem({...item, rollColor: e.target.value})} /></div>
                   <div className="col-span-2"><label className="text-[10px] font-bold text-emerald-700 uppercase">Quality</label><input className="w-full border p-2 rounded bg-white text-sm" value={item.quality || ''} onChange={e => setItem({...item, quality: e.target.value})} /></div>
                   <div className="col-span-1"><label className="text-[10px] font-bold text-emerald-700 uppercase">Qual No</label><input className="w-full border p-2 rounded bg-white text-sm" value={item.qualityNo || ''} onChange={e => setItem({...item, qualityNo: e.target.value})} /></div>
                   <div className="col-span-1"><label className="text-[10px] font-bold text-emerald-700 uppercase">Net Kgr</label><input type="number" className="w-full border p-2 rounded bg-white text-sm" value={item.netKgr || ''} onChange={e => setItem({...item, netKgr: e.target.value})} /></div>
                   <div className="col-span-2"><label className="text-[10px] font-bold text-emerald-700 uppercase">Width</label><input className="w-full border p-2 rounded bg-white text-sm" value={item.width || ''} onChange={e => setItem({...item, width: e.target.value})} /></div>
                </div>

                <div className="grid grid-cols-12 gap-3">
                   <div className="col-span-2"><label className="text-[10px] font-bold text-emerald-700 uppercase">Meters</label><input type="number" className="w-full border p-2 rounded bg-white text-sm font-bold" placeholder="0.00" value={item.meters || ''} onChange={e => setItem({...item, meters: e.target.value})} /></div>
                   <div className="col-span-2"><label className="text-[10px] font-bold text-emerald-700 uppercase">Price/M (€)</label><input type="number" className="w-full border p-2 rounded bg-white text-sm font-bold" placeholder="0.00" value={item.pricePerMeter || ''} onChange={e => setItem({...item, pricePerMeter: e.target.value})} /></div>
                   <div className="col-span-8 flex items-end"><button onClick={addItem} className="w-full bg-emerald-600 text-white py-2 rounded font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-colors">Add Item To List</button></div>
                </div>

                <div className="mt-4 space-y-2 max-h-60 overflow-y-auto pr-2">
                   {(newPurchase.items || []).length > 0 ? (newPurchase.items || []).map((i, idx) => (
                      <div key={idx} className="bg-white p-3 rounded border border-emerald-100 flex justify-between items-center text-sm shadow-sm animate-in fade-in">
                         <div>
                            <p className="font-bold text-emerald-900">{i.fabricCode} <span className="text-slate-400">|</span> {i.subCode}</p>
                            <p className="text-xs text-emerald-600">{i.location ? `[${i.location}] ` : ''}{i.designCol} {i.rollColor && `• ${i.rollColor}`} {i.width && `• ${i.width}cm`}</p>
                         </div>
                         <div className="text-right">
                            <p className="font-mono font-bold text-slate-700">{(parseFloat(i.meters)||0).toFixed(2)}m x €{(parseFloat(i.pricePerMeter)||0).toFixed(2)}</p>
                            <p className="font-bold text-emerald-600">€{(parseFloat(i.totalPrice)||0).toFixed(2)}</p>
                         </div>
                         <button onClick={() => setNewPurchase({...newPurchase, items: newPurchase.items.filter((_, x) => x !== idx)})} className="text-red-400 hover:text-red-600 ml-4"><Trash2 size={16}/></button>
                      </div>
                   )) : <div className="text-center py-4 text-emerald-400 italic text-sm">No items added yet. Use the form above or Import Excel.</div>}
                </div>
             </div>

             <div className="flex justify-end gap-3"><button onClick={() => setShowAdd(false)} className="px-6 py-3 rounded-lg font-bold text-slate-500 hover:bg-slate-100">Cancel</button><button onClick={savePurchase} className="bg-emerald-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg hover:bg-emerald-700">Save Purchase</button></div>
         </div>
       )}

       <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left">
             <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
               <tr>
                 <th className="p-4 pl-6">Invoice</th>
                 <th className="p-4">Supplier</th>
                 <th className="p-4">Date</th>
                 <th className="p-4 text-center">Items</th>
                 <th className="p-4 text-right">Meters Purchased</th>
                 <th className="p-4 text-right">Total Price</th>
                 <th className="p-4 text-right pr-6">Action</th>
               </tr>
             </thead>
             <tbody className="divide-y divide-slate-100">
                {filteredPurchasesList.map(p => {
                   const purchaseMetersSum = (p.items || []).reduce((sum, item) => sum + (parseFloat(item.meters) || 0), 0);

                   return (
                     <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4 pl-6 font-mono text-slate-600">#{p.invoiceNo}</td>
                        <td className="p-4 font-bold text-slate-800">{p.supplier || '-'}</td>
                        <td className="p-4 text-slate-500">{formatGreekDate(p.date)}</td>
                        <td className="p-4 text-center"><span className="bg-emerald-100 text-emerald-800 px-2 py-1 rounded text-xs font-bold">{(p.items||[]).length}</span></td>
                        <td className="p-4 text-right font-mono font-bold text-emerald-600">
                          {purchaseMetersSum.toFixed(2)} m
                        </td>
                        <td className="p-4 text-right font-bold text-slate-800">€{(parseFloat(p.finalPrice)||0).toFixed(2)}</td>
                        <td className="p-4 text-right pr-6 flex justify-end gap-3">
                          <button onClick={() => setViewInvoice(p)} className="text-blue-500 hover:text-blue-700"><Eye size={18}/></button>
                          <button onClick={() => { setNewPurchase(p); setEditingId(p.id); setShowAdd(true); }} className="text-slate-400 hover:text-blue-600"><Pencil size={18}/></button>
                          <button onClick={() => handleDelete(p.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={18}/></button>
                        </td>
                     </tr>
                   );
                })}
             </tbody>
          </table>
       </div>
    </div>
  );
};

// --- EXPENSES ---
const Expenses = ({ expenses, dateRangeStart, dateRangeEnd, onBack }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewInvoice, setViewInvoice] = useState(null);
  const [newExpense, setNewExpense] = useState({ company: '', taxId: '', invoiceNo: '', date: new Date().toISOString().split('T')[0], vatRate: 24, items: [] });
  const [currentItem, setCurrentItem] = useState({ description: '', netPrice: '' });

  if (viewInvoice) return <InvoiceViewer invoice={viewInvoice} type="Expense" onBack={() => setViewInvoice(null)} />;

  const addItem = () => {
      if (currentItem.description && currentItem.netPrice) {
          const net = parseFloat(currentItem.netPrice);
          const total = net * (1 + newExpense.vatRate/100);
          setNewExpense({ ...newExpense, items: [...newExpense.items, { ...currentItem, netPrice: net, totalPrice: total }] });
          setCurrentItem({ description: '', netPrice: '' });
      }
  };

  const saveExpense = async () => {
    const net = newExpense.items.reduce((sum, i) => sum + i.netPrice, 0);
    const vat = net * (newExpense.vatRate / 100);
    const expenseData = { ...newExpense, netPrice: net, vatAmount: vat, finalPrice: net + vat };
    
    if (editingId) { await updateDoc(doc(db, "expenses", editingId), expenseData); } 
    else { await addDoc(collection(db, "expenses"), expenseData); }
    
    setShowAdd(false);
    setEditingId(null);
    setNewExpense({ company: '', taxId: '', invoiceNo: '', date: new Date().toISOString().split('T')[0], vatRate: 24, items: [] });
  };

  const handleDelete = async (id) => { if(confirm("Delete this expense?")) await deleteDoc(doc(db, "expenses", id)); }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
            <button onClick={onBack} className="bg-white border p-2 rounded-lg text-slate-500 hover:bg-slate-50"><ArrowLeft/></button>
            <div><h2 className="text-2xl font-bold text-slate-800">Expenses</h2><p className="text-slate-500">Operational costs</p></div>
        </div>
        <button onClick={() => setShowAdd(true)} className="bg-orange-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-orange-700 shadow-lg flex items-center gap-2"><Plus size={20}/> New Expense</button>
      </div>

      {showAdd && (
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-orange-100 animate-in fade-in">
          <h3 className="font-bold text-lg mb-6">{editingId ? 'Edit' : 'New'} Expense</h3>
          <div className="grid grid-cols-5 gap-4 mb-6">
            <div><label className="text-xs font-bold text-slate-400 uppercase">Invoice #</label><input className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newExpense.invoiceNo || ''} onChange={e => setNewExpense({ ...newExpense, invoiceNo: e.target.value })} /></div>
            <div><label className="text-xs font-bold text-slate-400 uppercase">Company</label><input className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newExpense.company || ''} onChange={e => setNewExpense({ ...newExpense, company: e.target.value })} /></div>
            <div><label className="text-xs font-bold text-slate-400 uppercase">Tax ID / VAT #</label><input className="w-full border p-3 rounded-lg bg-slate-50 mt-1" placeholder="e.g. EL123456789" value={newExpense.taxId || ''} onChange={e => setNewExpense({ ...newExpense, taxId: e.target.value })} /></div>
            <div><label className="text-xs font-bold text-slate-400 uppercase">Date</label><input type="date" className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newExpense.date || ''} onChange={e => setNewExpense({ ...newExpense, date: e.target.value })} /></div>
            <div><label className="text-xs font-bold text-slate-400 uppercase">VAT %</label><input type="number" className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newExpense.vatRate || 24} onChange={e => setNewExpense({ ...newExpense, vatRate: e.target.value })} /></div>
          </div>
          
          <div className="bg-orange-50 p-6 rounded-xl mb-6">
             <h4 className="font-bold text-orange-800 mb-4 text-sm uppercase">Expense Items</h4>
             <div className="flex gap-4 mb-4 items-end">
                <div className="flex-1"><label className="text-xs font-bold text-slate-400 uppercase">Description</label><input className="w-full border p-3 rounded-lg bg-white" value={currentItem.description} onChange={e => setCurrentItem({ ...currentItem, description: e.target.value })} /></div>
                <div className="w-32"><label className="text-xs font-bold text-slate-400 uppercase">Net €</label><input type="number" className="w-full border p-3 rounded-lg bg-white" value={currentItem.netPrice} onChange={e => setCurrentItem({ ...currentItem, netPrice: e.target.value })} /></div>
                <button onClick={addItem} className="bg-orange-600 text-white px-6 py-3 rounded-lg font-bold shadow-lg">Add</button>
             </div>
             {newExpense.items.map((item, idx) => (
                 <div key={idx} className="flex justify-between items-center border-t border-orange-200 py-2">
                     <span className="text-orange-900">{item.description}</span>
                     <span className="text-orange-900 font-bold">€{item.netPrice.toFixed(2)}</span>
                     <button onClick={() => setNewExpense({...newExpense, items: newExpense.items.filter((_, i) => i !== idx)})} className="text-red-500"><Trash2 size={16}/></button>
                 </div>
             ))}
          </div>

          <div className="flex justify-end gap-3">
            <button onClick={() => { setShowAdd(false); setEditingId(null); setNewExpense({ company: '', taxId: '', invoiceNo: '', date: new Date().toISOString().split('T')[0], vatRate: 24, items: [] }); }} className="px-6 py-3 rounded-lg font-bold text-slate-500">Cancel</button>
            <button onClick={saveExpense} className="bg-orange-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg">Save</button>
          </div>
        </div>
      )}

      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
            <tr>
              <th className="p-4 pl-6">Invoice</th>
              <th className="p-4">Company</th>
              <th className="p-4">Tax ID</th>
              <th className="p-4">Date</th>
              <th className="p-4 text-right">Net</th>
              <th className="p-4 text-right">VAT</th>
              <th className="p-4 text-right">Total</th>
              <th className="p-4 text-right pr-6"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(expenses||[]).filter(e => e.date >= dateRangeStart && e.date <= dateRangeEnd).map(e => (
              <tr key={e.id} className="hover:bg-slate-50">
                <td className="p-4 pl-6 font-mono text-slate-600">#{e.invoiceNo}</td>
                <td className="p-4 font-bold text-slate-800">{e.company}</td>
                <td className="p-4 font-mono text-xs text-slate-500">{e.taxId || '-'}</td>
                <td className="p-4 text-slate-500">{formatGreekDate(e.date)}</td>
                <td className="p-4 text-right">€{(e.netPrice || 0).toFixed(2)}</td>
                <td className="p-4 text-right">€{(e.vatAmount || 0).toFixed(2)}</td>
                <td className="p-4 text-right font-bold text-slate-800">€{(e.finalPrice || 0).toFixed(2)}</td>
                <td className="p-4 text-right pr-6 flex justify-end gap-3">
                  <button onClick={() => setViewInvoice(e)} className="text-blue-500 hover:text-blue-700"><Eye size={18}/></button>
                  <button onClick={() => { setNewExpense(e); setEditingId(e.id); setShowAdd(true); }} className="text-slate-400 hover:text-blue-600"><Pencil size={18}/></button>
                  <button onClick={() => handleDelete(e.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={18}/></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
};

// --- CONTACT LIST ---
const ContactList = ({ title, data, collectionName, onBack }) => {
   const [showAdd, setShowAdd] = useState(false); 
   const [editingId, setEditingId] = useState(null); 
   const [newContact, setNewContact] = useState({ name: '', contact: '', email: '', phone: '', vatNumber: '', address: '', city: '', postalCode: '', iban: '', notes: '' });
   
   const [searchTerm, setSearchTerm] = useState('');

   const handleSave = async () => { 
       if (editingId) { await updateDoc(doc(db, collectionName, editingId), newContact); } 
       else { await addDoc(collection(db, collectionName), newContact); } 
       setShowAdd(false); setEditingId(null); 
       setNewContact({ name: '', contact: '', email: '', phone: '', vatNumber: '', address: '', city: '', postalCode: '', iban: '', notes: '' }); 
   };
   
   const handleDelete = async (id) => { if(confirm("Delete this contact?")) await deleteDoc(doc(db, collectionName, id)); }

   const filteredData = (data || []).filter(d => {
       const s = searchTerm.toLowerCase().trim();
       if (!s) return true;
       return (
           String(d.name || '').toLowerCase().includes(s) ||
           String(d.vatNumber || '').toLowerCase().includes(s) ||
           String(d.contact || '').toLowerCase().includes(s) ||
           String(d.phone || '').toLowerCase().includes(s) ||
           String(d.notes || '').toLowerCase().includes(s) 
       );
   });

   return (
      <div className="space-y-6">
         <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
                <button onClick={onBack} className="bg-white border p-2 rounded-lg text-slate-500 hover:bg-slate-50"><ArrowLeft/></button>
                <div><h2 className="text-2xl font-bold text-slate-800">{title}</h2><p className="text-slate-500">Manage directory</p></div>
            </div>
            <button onClick={() => setShowAdd(true)} className="bg-slate-800 text-white px-6 py-3 rounded-xl font-bold hover:bg-black shadow-lg flex items-center gap-2"><Plus size={20}/> Add {title}</button>
         </div>

         {!showAdd && (
             <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4 transition-all">
                <Search className="text-slate-400" size={20}/>
                <input 
                   className="w-full bg-transparent outline-none font-medium text-slate-700" 
                   placeholder={`Search ${title} by Name, VAT, Contact, Phone, or Notes...`} 
                   value={searchTerm} 
                   onChange={e => setSearchTerm(e.target.value)} 
                />
             </div>
         )}

         {showAdd && (
             <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 animate-in fade-in">
                 <h3 className="font-bold text-lg mb-6">{editingId ? `Edit` : `Add`} {title}</h3>
                 
                 <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                     <input className="border p-3 rounded-lg bg-slate-50" placeholder="Company Name" value={newContact.name || ''} onChange={e => setNewContact({...newContact, name: e.target.value})} />
                     <input className="border p-3 rounded-lg bg-slate-50" placeholder="VAT Number" value={newContact.vatNumber || ''} onChange={e => setNewContact({...newContact, vatNumber: e.target.value})} />
                     <input className="border p-3 rounded-lg bg-slate-50" placeholder="Contact Person" value={newContact.contact || ''} onChange={e => setNewContact({...newContact, contact: e.target.value})} />
                     <input className="border p-3 rounded-lg bg-slate-50" placeholder="Email" value={newContact.email || ''} onChange={e => setNewContact({...newContact, email: e.target.value})} />
                     <input className="border p-3 rounded-lg bg-slate-50" placeholder="Phone" value={newContact.phone || ''} onChange={e => setNewContact({...newContact, phone: e.target.value})} />
                     <input className="border p-3 rounded-lg bg-slate-50" placeholder="Address" value={newContact.address || ''} onChange={e => setNewContact({...newContact, address: e.target.value})} />
                     <input className="border p-3 rounded-lg bg-slate-50" placeholder="City" value={newContact.city || ''} onChange={e => setNewContact({...newContact, city: e.target.value})} />
                     <input className="border p-3 rounded-lg bg-slate-50" placeholder="IBAN" value={newContact.iban || ''} onChange={e => setNewContact({...newContact, iban: e.target.value})} />
                 </div>
                 
                 <div className="mb-6">
                     <textarea 
                        className="w-full border p-3 rounded-lg bg-slate-50 resize-none font-medium text-slate-700" 
                        placeholder="Add specific notes, terms, or reminders about this contact..." 
                        rows="3"
                        value={newContact.notes || ''} 
                        onChange={e => setNewContact({...newContact, notes: e.target.value})} 
                     />
                 </div>

                 <div className="flex justify-end gap-3">
                     <button onClick={() => { setShowAdd(false); setEditingId(null); setNewContact({ name: '', contact: '', email: '', phone: '', vatNumber: '', address: '', city: '', postalCode: '', iban: '', notes: '' });}} className="px-6 py-3 rounded-lg font-bold text-slate-500 hover:bg-slate-50">Cancel</button>
                     <button onClick={handleSave} className="bg-slate-800 text-white px-8 py-3 rounded-lg font-bold shadow-lg hover:bg-black">Save</button>
                 </div>
             </div>
         )}
         
         <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
             <table className="w-full text-sm text-left">
                 <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                     <tr><th className="p-4 pl-6">Company</th><th className="p-4">Contact</th><th className="p-4">Details</th><th className="p-4 text-right pr-6">Action</th></tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100">
                     {filteredData.map(d => (
                         <tr key={d.id} className="hover:bg-slate-50 transition-colors">
                             <td className="p-4 pl-6 align-top">
                                 <p className="font-bold text-slate-800">{d.name}</p>
                                 <p className="text-xs text-slate-400">{d.vatNumber}</p>
                             </td>
                             <td className="p-4 align-top">
                                 <p className="text-slate-700">{d.contact}</p>
                                 <p className="text-xs text-slate-400">{d.phone}</p>
                             </td>
                             <td className="p-4 text-slate-500 text-xs align-top">
                                 <p>{d.address} {d.city} {d.iban}</p>
                                 {d.notes && <p className="mt-2 text-amber-700 font-medium italic bg-amber-50 p-2 rounded border border-amber-100 whitespace-pre-wrap">📝 {d.notes}</p>}
                             </td>
                             <td className="p-4 text-right pr-6 flex justify-end gap-3 align-top pt-5">
                                 <button onClick={() => { setNewContact(d); setEditingId(d.id); setShowAdd(true); }} className="text-slate-400 hover:text-blue-600"><Pencil size={18}/></button>
                                 <button onClick={() => handleDelete(d.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={18}/></button>
                             </td>
                         </tr>
                     ))}
                     {filteredData.length === 0 && (
                         <tr><td colSpan="4" className="p-8 text-center text-slate-400 italic">No contacts found.</td></tr>
                     )}
                 </tbody>
             </table>
         </div>
      </div>
   );
};

// --- SAMPLES TAB ---
const SamplesTab = ({ samples, customers, fabrics, onBack }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [viewLog, setViewLog] = useState(null); 
  const [editingId, setEditingId] = useState(null); 
  const [newLog, setNewLog] = useState({ date: new Date().toISOString().split('T')[0], customer: '', notes: '', items: [] });
  const [item, setItem] = useState({ fabricCode: '', description: '', meters: '', price: '' });

  if (viewLog) return <SampleSlipViewer sampleLog={viewLog} onBack={() => setViewLog(null)} />;
  
  const addItem = () => { if(item.fabricCode) { setNewLog({...newLog, items: [...newLog.items, item]}); setItem({ fabricCode: '', description: '', meters: '', price: '' }); }};
  const saveLog = async () => { if (newLog.customer && newLog.items.length > 0) { if (editingId) { await updateDoc(doc(db, "samples", editingId), newLog); } else { await addDoc(collection(db, "samples"), { ...newLog, createdAt: Date.now() }); } setShowAdd(false); setEditingId(null); setNewLog({ date: new Date().toISOString().split('T')[0], customer: '', notes: '', items: [] }); }};
  const handleEdit = (log) => { setNewLog(log); setEditingId(log.id); setShowAdd(true); };
  const deleteSample = async (id) => { if(confirm("Delete this log?")) await deleteDoc(doc(db, "samples", id)); };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
            <button onClick={onBack} className="bg-white border p-2 rounded-lg text-slate-500 hover:bg-slate-50"><ArrowLeft/></button>
            <div><h2 className="text-2xl font-bold text-slate-800">Sample Shipments</h2><p className="text-slate-500">Track samples sent to prospects</p></div>
        </div>
        <button onClick={() => setShowAdd(true)} className="bg-purple-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-purple-700 shadow-lg shadow-purple-200 transition-all flex items-center gap-2"><Plus size={20}/> New Shipment</button>
      </div>

      {showAdd && (
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-purple-100 animate-in fade-in">
          <h3 className="font-bold text-lg mb-6 text-slate-800">{editingId ? 'Edit Shipment' : 'Log Shipment'}</h3>
          <div className="grid grid-cols-2 gap-6 mb-6">
             <div><label className="text-xs font-bold text-slate-400 uppercase">Date</label><input type="date" className="w-full border p-3 rounded-lg bg-slate-50 mt-1" value={newLog.date} onChange={e => setNewLog({...newLog, date: e.target.value})} /></div>
             <div><label className="text-xs font-bold text-slate-400 uppercase">Customer (Type/Select)</label><input className="w-full border p-3 rounded-lg bg-slate-50 mt-1" list="customer-options" value={newLog.customer} onChange={e => setNewLog({...newLog, customer: e.target.value})} placeholder="e.g. New Lead Corp"/><datalist id="customer-options">{(customers || []).map(c => <option key={c.id} value={c.name} />)}</datalist></div>
             <div className="col-span-2"><label className="text-xs font-bold text-slate-400 uppercase">Notes</label><input className="w-full border p-3 rounded-lg bg-slate-50 mt-1" placeholder="e.g. Sent via DHL" value={newLog.notes} onChange={e => setNewLog({...newLog, notes: e.target.value})} /></div>
          </div>
          <div className="bg-purple-50 p-6 rounded-xl mb-6">
             <h4 className="font-bold text-purple-800 mb-4 text-sm uppercase">Fabrics</h4>
             <div className="flex gap-4 items-end mb-2">
                <div className="flex-1"><label className="text-xs font-bold text-purple-400">Fabric/Roll</label><input className="w-full border p-3 rounded-lg bg-white" list="fabric-roll-options" value={item.fabricCode} onChange={e => setItem({...item, fabricCode: e.target.value})} placeholder="Select Roll or Type Name"/>
                  <datalist id="fabric-roll-options">
                    {(fabrics || []).flatMap(fabric => 
                      (fabric.rolls || []).map(roll => (
                        <option 
                          key={roll.rollId} 
                          value={`${fabric.mainCode} ${roll.subCode} - ${fabric.name}`} 
                        />
                      ))
                    )}
                  </datalist>
                </div>
                
                <div className="flex-1"><label className="text-xs font-bold text-purple-400">Details</label><input className="w-full border p-3 rounded-lg bg-white" placeholder="Color / Subcode" value={item.description} onChange={e => setItem({...item, description: e.target.value})} /></div>
                <div className="w-24"><label className="text-xs font-bold text-purple-400">Length</label><input className="w-full border p-3 rounded-lg bg-white" placeholder="M" value={item.meters} onChange={e => setItem({...item, meters: e.target.value})} /></div>
                <div className="w-24"><label className="text-xs font-bold text-purple-400">Price (€)</label><input className="w-full border p-3 rounded-lg bg-white" placeholder="€" value={item.price} onChange={e => setItem({...item, price: e.target.value})} /></div>
                <button onClick={addItem} className="bg-purple-600 text-white px-6 py-3 rounded-lg font-bold h-[50px] shadow-md">Add</button>
             </div>
             {newLog.items.map((i, idx) => (
                 <div key={idx} className="flex justify-between items-center border-t border-purple-100 py-2 mt-2">
                    <span className="font-bold text-purple-900">{i.fabricCode}</span>
                    <span className="text-purple-600">{i.description}</span>
                    <span className="text-purple-800 font-mono">{i.meters ? i.meters + 'm' : ''}</span>
                    <span className="text-purple-700 font-bold">{i.price ? '€'+i.price : ''}</span>
                    <button onClick={() => setNewLog({...newLog, items: newLog.items.filter((_, x) => x !== idx)})} className="text-red-400 hover:text-red-600"><Trash2 size={16}/></button>
                 </div>
             ))}
          </div>
          <div className="flex justify-end gap-3"><button onClick={() => setShowAdd(false)} className="px-6 py-3 rounded-lg font-bold text-slate-500 hover:bg-slate-100">Cancel</button><button onClick={saveLog} className="bg-purple-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg hover:bg-purple-700">Save Log</button></div>
        </div>
      )}

      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase font-semibold"><tr><th className="p-4 pl-6">Date</th><th className="p-4">Customer</th><th className="p-4 text-center">Items</th><th className="p-4">Notes</th><th className="p-4 text-right pr-6">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {(samples || []).length > 0 ? samples.map(s => (
              <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                <td className="p-4 pl-6 text-slate-500">{s.date}</td><td className="p-4 font-bold text-slate-800">{s.customer}</td><td className="p-4 text-center"><span className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs font-bold">{(s.items || []).length} Fabrics</span></td><td className="p-4 text-slate-500 italic">{s.notes}</td>
                <td className="p-4 text-right pr-6 flex justify-end gap-3"><button onClick={() => setViewLog(s)} className="text-blue-500 hover:text-blue-700"><Eye size={18}/></button><button onClick={() => handleEdit(s)} className="text-slate-400 hover:text-blue-600"><Pencil size={18}/></button><button onClick={() => deleteSample(s.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={18}/></button></td>
              </tr>
            )) : <tr><td colSpan="5" className="p-8 text-center text-slate-400 italic">No shipments logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// --- CALENDAR & NOTES TAB ---
const CalendarTab = ({ onBack }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [notes, setNotes] = useState({});
  const [selectedDate, setSelectedDate] = useState(null);
  const [noteText, setNoteText] = useState('');

  useEffect(() => {
    // Fetch all notes from Firebase
    const unsub = onSnapshot(collection(db, 'calendar_notes'), (snap) => {
      const fetchedNotes = {};
      snap.docs.forEach(d => { fetchedNotes[d.id] = d.data().text; });
      setNotes(fetchedNotes);
    });
    return () => unsub();
  }, []);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  
  // 0 = Sunday, 1 = Monday. Let's adjust so the calendar starts on Monday (European standard)
  let firstDayOfMonth = new Date(year, month, 1).getDay() - 1;
  if (firstDayOfMonth === -1) firstDayOfMonth = 6; 
  
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const days = [];
  
  // Pad empty days at the start of the month
  for (let i = 0; i < firstDayOfMonth; i++) { days.push(null); }
  for (let i = 1; i <= daysInMonth; i++) { days.push(i); }

  const openNote = (day) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedDate(dateStr);
    setNoteText(notes[dateStr] || '');
  };

  const saveNote = async () => {
    if (!noteText.trim()) {
      await deleteDoc(doc(db, "calendar_notes", selectedDate));
    } else {
      await setDoc(doc(db, "calendar_notes", selectedDate), { text: noteText });
    }
    setSelectedDate(null);
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl border shadow-sm">
        <div className="flex items-center gap-4">
            <button onClick={onBack} className="bg-white border p-2 rounded-lg text-slate-500 hover:bg-slate-50"><ArrowLeft/></button>
            <div><h2 className="text-2xl font-bold text-slate-800">Calendar</h2><p className="text-slate-500">Plan and save daily notes</p></div>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => setCurrentDate(new Date(year, month - 1, 1))} className="p-2 border rounded-lg hover:bg-slate-50 text-slate-500"><ChevronLeft size={20}/></button>
          <h3 className="text-xl font-bold w-48 text-center text-slate-800">{monthNames[month]} {year}</h3>
          <button onClick={() => setCurrentDate(new Date(year, month + 1, 1))} className="p-2 border rounded-lg hover:bg-slate-50 text-slate-500"><ChevronRight size={20}/></button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <div className="grid grid-cols-7 gap-4 mb-4">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
            <div key={d} className="text-center font-bold text-slate-400 uppercase text-xs tracking-wider">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-4">
          {days.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="h-28 bg-slate-50 rounded-xl border border-dashed border-slate-200"></div>;
            
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const hasNote = notes[dateStr];
            
            // Check if this cell is today's exact date
            const today = new Date();
            const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();

            return (
              <div 
                key={dateStr} 
                onClick={() => openNote(day)}
                className={`h-28 p-3 rounded-xl border transition-all cursor-pointer hover:-translate-y-1 hover:shadow-md flex flex-col ${isToday ? 'border-amber-500 bg-amber-50 shadow-sm' : 'border-slate-100 bg-white'}`}
              >
                <div className="flex justify-between items-start">
                  <span className={`font-bold ${isToday ? 'text-amber-600 text-lg' : 'text-slate-700'}`}>{day}</span>
                  {hasNote && <span className="w-2.5 h-2.5 rounded-full bg-blue-500 mt-1 shadow-sm"></span>}
                </div>
                {hasNote && <p className="text-[10px] text-slate-500 mt-auto overflow-hidden text-ellipsis line-clamp-3 font-medium leading-tight">{hasNote}</p>}
              </div>
            );
          })}
        </div>
      </div>

      {selectedDate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md animate-in zoom-in-95">
            <h3 className="text-xl font-bold mb-4 text-slate-800 flex justify-between items-center">
              Notes for {selectedDate}
              <button onClick={() => setSelectedDate(null)} className="text-slate-400 hover:text-slate-600"><X size={20}/></button>
            </h3>
            <textarea 
              className="w-full border p-4 rounded-xl bg-slate-50 h-40 resize-none font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
              placeholder="Type your notes, reminders, or tasks for this day..."
              value={noteText}
              onChange={e => setNoteText(e.target.value)}
              autoFocus
            />
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setSelectedDate(null)} className="px-6 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-50">Cancel</button>
              <button onClick={saveNote} className="bg-blue-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg hover:bg-blue-700">Save Note</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


// --- MAIN APP COMPONENT ---
const FabricERP = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dateRangeStart, setDateRangeStart] = useState('2025-01-01');
  const [dateRangeEnd, setDateRangeEnd] = useState('2027-12-31');

  // FIREBASE STATES
  const [fabrics, setFabrics] = useState([]);
  const [orders, setOrders] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [samples, setSamples] = useState([]);
  const [customerOrders, setCustomerOrders] = useState([]);

  useEffect(() => {
    // Dynamically Load PDF Script
    const script = document.createElement('script');
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
    script.async = true;
    document.body.appendChild(script);

    if (!isAuthenticated) return;
    const unsubFab = onSnapshot(collection(db, 'fabrics'), (snap) => setFabrics(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubOrd = onSnapshot(query(collection(db, 'orders'), orderBy('date', 'desc')), (snap) => setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubPur = onSnapshot(query(collection(db, 'purchases'), orderBy('date', 'desc')), (snap) => setPurchases(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubExp = onSnapshot(query(collection(db, 'expenses'), orderBy('date', 'desc')), (snap) => setExpenses(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubSup = onSnapshot(collection(db, 'suppliers'), (snap) => setSuppliers(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubCus = onSnapshot(collection(db, 'customers'), (snap) => setCustomers(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubSamp = onSnapshot(query(collection(db, 'samples'), orderBy('createdAt', 'desc')), (snap) => setSamples(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubCustOrd = onSnapshot(query(collection(db, 'customer_orders'), orderBy('date', 'desc')), (snap) => setCustomerOrders(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    
    return () => { unsubFab(); unsubOrd(); unsubPur(); unsubExp(); unsubSup(); unsubCus(); unsubSamp(); unsubCustOrd(); document.body.removeChild(script); };
  }, [isAuthenticated]);

  if (!isAuthenticated) return <LoginScreen onLogin={setIsAuthenticated} />;

  const NavItem = ({ id, icon: Icon, label }) => (
    <button 
      onClick={() => setActiveTab(id)} 
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 font-medium ${activeTab === id ? 'bg-amber-500 text-white shadow-lg shadow-amber-200' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
    >
      <Icon size={20} />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-800">
      
      {/* SIDEBAR NAVIGATION (FIXED LEFT) */}
      <aside className="w-64 bg-slate-900 text-white flex-shrink-0 hidden lg:flex flex-col h-screen sticky top-0 overflow-y-auto">
        <div className="p-8">
           <div className="flex justify-center mx-auto mb-6">
              <img src="/logo.png" alt="Logo" className="w-28 h-28 object-contain"/>
           </div>
           <div className="text-center">
              <h1 className="font-bold text-xl tracking-tight">Elgrecotex</h1>
              <p className="text-xs text-slate-500 uppercase tracking-widest">Enterprise 5.14</p>
           </div>
        </div>
        <nav className="flex-1 px-4 space-y-2">
           <p className="px-4 text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 mt-4">Main</p>
           <NavItem id="dashboard" icon={Home} label="Dashboard" />
           <NavItem id="inventory" icon={Package} label="Inventory" />
           <NavItem id="calendar" icon={Calendar} label="Calendar" />
           
           <p className="px-4 text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 mt-6">Finance</p>
           <NavItem id="customerorders" icon={ClipboardList} label="Customer Orders" />
           <NavItem id="salesinvoices" icon={FileText} label="Sales Invoices" />
           <NavItem id="purchases" icon={BarChart3} label="Purchases" />
           <NavItem id="expenses" icon={DollarSign} label="Expenses" />
           
           <p className="px-4 text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 mt-6">CRM & More</p>
           <NavItem id="samples" icon={Tag} label="Samples" />
           <NavItem id="customers" icon={Users} label="Customers" />
           <NavItem id="suppliers" icon={Users} label="Suppliers" />
        </nav>
        <div className="p-4 mt-auto">
           <button onClick={() => setIsAuthenticated(false)} className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-xl transition-colors"><LogOut size={20} /> Sign Out</button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        
        {/* TOP HEADER */}
        <header className="bg-white border-b border-slate-200 h-20 px-8 flex justify-between items-center flex-shrink-0">
           <div className="lg:hidden flex items-center gap-3"><div className="w-8 h-8 bg-amber-500 rounded flex items-center justify-center text-white font-bold">E</div><span className="font-bold text-slate-800">Elgrecotex</span></div>
           <div className="hidden lg:block"><h2 className="text-xl font-bold text-slate-800">{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h2></div>
           
           <div className="flex items-center gap-4">
              <div className="flex items-center bg-slate-100 rounded-lg p-1 border border-slate-200">
                 <input type="date" value={dateRangeStart} onChange={e => setDateRangeStart(e.target.value)} className="bg-transparent text-sm font-medium px-2 py-1 outline-none text-slate-600" />
                 <span className="text-slate-400">-</span>
                 <input type="date" value={dateRangeEnd} onChange={e => setDateRangeEnd(e.target.value)} className="bg-transparent text-sm font-medium px-2 py-1 outline-none text-slate-600" />
              </div>
              <div className="h-8 w-px bg-slate-200 mx-2"></div>
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center font-bold">A</div>
                 <div className="hidden md:block"><p className="text-sm font-bold text-slate-700">Admin User</p><p className="text-xs text-slate-400">Manager</p></div>
              </div>
           </div>
        </header>

        {/* SCROLLABLE CONTENT */}
        <div className="flex-1 overflow-y-auto p-8" id="main-scroll-container">
           <div className="max-w-7xl mx-auto">
              {activeTab === 'dashboard' && <Dashboard fabrics={fabrics} orders={orders} purchases={purchases} expenses={expenses} suppliers={suppliers} customers={customers} samples={samples} customerOrders={customerOrders} dateRangeStart={dateRangeStart} dateRangeEnd={dateRangeEnd} onNavigate={setActiveTab} />}
              {activeTab === 'inventory' && <InventoryTab fabrics={fabrics} purchases={purchases} suppliers={suppliers} onBack={() => setActiveTab('dashboard')} />}
              {activeTab === 'calendar' && <CalendarTab onBack={() => setActiveTab('dashboard')} />}
              {activeTab === 'customerorders' && <CustomerOrders orders={customerOrders} customers={customers} fabrics={fabrics} onBack={() => setActiveTab('dashboard')} />}
              {activeTab === 'salesinvoices' && <SalesInvoices orders={orders} customers={customers} fabrics={fabrics} dateRangeStart={dateRangeStart} dateRangeEnd={dateRangeEnd} onBack={() => setActiveTab('dashboard')} />}
              {activeTab === 'purchases' && <Purchases purchases={purchases} suppliers={suppliers} fabrics={fabrics} dateRangeStart={dateRangeStart} dateRangeEnd={dateRangeEnd} onBack={() => setActiveTab('dashboard')} />}
              {activeTab === 'expenses' && <Expenses expenses={expenses} dateRangeStart={dateRangeStart} dateRangeEnd={dateRangeEnd} onBack={() => setActiveTab('dashboard')} />}
              {activeTab === 'suppliers' && <ContactList title="Suppliers" data={suppliers} collectionName="suppliers" onBack={() => setActiveTab('dashboard')} />}
              {activeTab === 'customers' && <ContactList title="Customers" data={customers} collectionName="customers" onBack={() => setActiveTab('dashboard')} />}
              {activeTab === 'samples' && <SamplesTab samples={samples} customers={customers} fabrics={fabrics} onBack={() => setActiveTab('dashboard')} />}
           </div>
        </div>
      </main>
    </div>
  );
};

export default FabricERP;