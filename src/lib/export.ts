import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { format } from 'date-fns'
import { id } from 'date-fns/locale'
import type { Attendance, Employee } from '../types'

export function exportAttendanceToExcel(
  attendances: Attendance[],
  employees: Employee[],
  month: string
) {
  const empMap = Object.fromEntries(employees.map((e) => [e.id, e]))
  const rows = attendances.map((a) => {
    const emp = empMap[a.employee_id] || {}
    return {
      'Tanggal': a.date,
      'NIK': (emp as Employee).nik || '-',
      'Nama': (emp as Employee).name || '-',
      'Departemen': (emp as Employee).department || '-',
      'Jabatan': (emp as Employee).position || '-',
      'Jam Masuk': a.check_in ? format(new Date(a.check_in), 'HH:mm') : '-',
      'Jam Keluar': a.check_out ? format(new Date(a.check_out), 'HH:mm') : '-',
      'Status': statusLabel(a.status),
      'Terlambat (mnt)': a.late_minutes || 0,
      'Lembur (mnt)': a.overtime_minutes || 0,
      'Metode': a.check_in_method,
      'Catatan': a.notes || '',
    }
  })

  const ws = XLSX.utils.json_to_sheet(rows)
  ws['!cols'] = [
    { wch: 12 }, { wch: 12 }, { wch: 25 }, { wch: 15 }, { wch: 20 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 13 }, { wch: 10 }, { wch: 20 }
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Absensi')
  XLSX.writeFile(wb, `Absensi_${month}.xlsx`)
}

export function exportAttendanceToPDF(
  attendances: Attendance[],
  employees: Employee[],
  month: string,
  companyName: string
) {
  const empMap = Object.fromEntries(employees.map((e) => [e.id, e]))
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })

  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text('REKAP ABSENSI KARYAWAN', 148.5, 18, { align: 'center' })
  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  doc.text(companyName, 148.5, 26, { align: 'center' })
  doc.text(`Periode: ${month}`, 148.5, 33, { align: 'center' })

  const rows = attendances.map((a) => {
    const emp = empMap[a.employee_id] as Employee
    return [
      a.date,
      emp?.nik || '-',
      emp?.name || '-',
      emp?.department || '-',
      a.check_in ? format(new Date(a.check_in), 'HH:mm') : '-',
      a.check_out ? format(new Date(a.check_out), 'HH:mm') : '-',
      statusLabel(a.status),
      a.late_minutes ? `${a.late_minutes} mnt` : '-',
      a.check_in_method || '-',
    ]
  })

  autoTable(doc, {
    head: [['Tanggal', 'NIK', 'Nama', 'Dept', 'Masuk', 'Keluar', 'Status', 'Terlambat', 'Metode']],
    body: rows,
    startY: 40,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [26, 95, 173], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  })

  doc.text(
    `Dicetak: ${format(new Date(), 'dd MMMM yyyy HH:mm', { locale: id })} — AbsensiKu Pro`,
    148.5,
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10,
    { align: 'center' }
  )

  doc.save(`Absensi_${month}.pdf`)
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    present: 'Hadir',
    late: 'Terlambat',
    absent: 'Tidak Hadir',
    leave: 'Izin/Cuti',
    holiday: 'Libur',
  }
  return map[status] || status
}

export function exportEmployeesToExcel(employees: Employee[]) {
  const rows = employees.map((e) => ({
    NIK: e.nik,
    Nama: e.name,
    Jabatan: e.position,
    Departemen: e.department,
    Email: e.email,
    Telepon: e.phone,
    Status: e.status === 'active' ? 'Aktif' : e.status === 'on_leave' ? 'Cuti' : 'Tidak Aktif',
    'Saldo Cuti': e.leave_balance,
    'Jumlah Device': e.registered_devices?.length || 0,
    'Tanggal Daftar': format(new Date(e.created_at), 'dd/MM/yyyy'),
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Karyawan')
  XLSX.writeFile(wb, `Karyawan_${format(new Date(), 'yyyy-MM-dd')}.xlsx`)
}
