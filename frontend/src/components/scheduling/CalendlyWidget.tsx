import { useEffect } from 'react'
import { useCandidateStore } from '../../store/candidateStore'

interface CalendlyWidgetProps {
  url: string
  candidateId?: number
  candidateName?: string
  candidateEmail?: string
  onEventScheduled?: (uri: string) => void
}

declare global {
  interface Window {
    Calendly?: {
      initInlineWidget: (opts: {
        url: string
        parentElement: HTMLElement
        prefill?: Record<string, unknown>
      }) => void
    }
  }
}

export function CalendlyWidget({
  url,
  candidateId,
  candidateName,
  candidateEmail,
  onEventScheduled,
}: CalendlyWidgetProps) {
  useEffect(() => {
    // Load Calendly widget script if not already loaded
    if (!document.getElementById('calendly-script')) {
      const script = document.createElement('script')
      script.id = 'calendly-script'
      script.src = 'https://assets.calendly.com/assets/external/widget.js'
      script.async = true
      document.head.appendChild(script)

      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = 'https://assets.calendly.com/assets/external/widget.css'
      document.head.appendChild(link)
    }

    // Listen for Calendly events
    const handler = (e: MessageEvent) => {
      if (e.data?.event === 'calendly.event_scheduled') {
        const eventUri = e.data.payload?.event?.uri || ''
        onEventScheduled?.(eventUri)
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [onEventScheduled])

  // Build Calendly URL with prefill params
  const buildUrl = () => {
    const params = new URLSearchParams()
    if (candidateName) params.set('name', candidateName)
    if (candidateEmail) params.set('email', candidateEmail)
    if (candidateId) params.set('a1', String(candidateId)) // custom answer
    return `${url}?${params.toString()}&hide_event_type_details=1&background_color=f8fafc`
  }

  return (
    <div
      className="calendly-inline-widget"
      data-url={buildUrl()}
      style={{ minWidth: '320px', height: '630px' }}
    >
      <script type="text/javascript">
        {`
          (function() {
            var script = document.createElement('script');
            script.src = 'https://assets.calendly.com/assets/external/widget.js';
            document.head.appendChild(script);
          })();
        `}
      </script>
    </div>
  )
}
