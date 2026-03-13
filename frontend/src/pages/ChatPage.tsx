import { ChatWidget } from '../components/chat/ChatWidget'

export default function ChatPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Candidate Interview</h1>
        <p className="text-gray-500 text-sm mt-1">AI-powered automated first-round screening</p>
      </div>
      <ChatWidget />
    </div>
  )
}
