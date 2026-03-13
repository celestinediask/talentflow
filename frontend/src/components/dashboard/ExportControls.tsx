import { exportApi } from '../../api/export'
import { Download, FileText, BarChart2 } from 'lucide-react'

interface ExportControlsProps {
  roleId?: number
  candidateId?: number
  showCandidatePDF?: boolean
}

export function ExportControls({ roleId, candidateId, showCandidatePDF = false }: ExportControlsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => exportApi.downloadCandidatesCSV(roleId)}
        className="btn-secondary text-xs flex items-center gap-1.5"
      >
        <Download size={13} /> Candidates CSV
      </button>
      <button
        onClick={() => exportApi.downloadRankingsPDF(roleId)}
        className="btn-secondary text-xs flex items-center gap-1.5"
      >
        <BarChart2 size={13} /> Rankings PDF
      </button>
      {showCandidatePDF && candidateId && (
        <button
          onClick={() => exportApi.downloadCandidatePDF(candidateId)}
          className="btn-secondary text-xs flex items-center gap-1.5"
        >
          <FileText size={13} /> Candidate PDF
        </button>
      )}
    </div>
  )
}
