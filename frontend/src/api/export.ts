export const exportApi = {
  downloadCandidatesCSV: (roleId?: number) => {
    const url = roleId ? `/api/export/candidates/csv?role_id=${roleId}` : '/api/export/candidates/csv'
    window.open(url, '_blank')
  },

  downloadCandidatePDF: (candidateId: number) => {
    window.open(`/api/export/candidate/${candidateId}/pdf`, '_blank')
  },

  downloadRankingsPDF: (roleId?: number) => {
    const url = roleId ? `/api/export/rankings/pdf?role_id=${roleId}` : '/api/export/rankings/pdf'
    window.open(url, '_blank')
  },
}
