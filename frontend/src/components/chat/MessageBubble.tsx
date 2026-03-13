import type { ChatMessage } from '../../types'
import { Bot, User } from 'lucide-react'

interface MessageBubbleProps {
  message: ChatMessage
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isBot = message.role === 'bot'

  return (
    <div className={`flex gap-3 ${isBot ? 'justify-start' : 'justify-end'}`}>
      {isBot && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/50 flex items-center justify-center">
          <Bot size={16} className="text-primary-600 dark:text-primary-400" />
        </div>
      )}
      <div
        className={`max-w-[78%] rounded-2xl px-4 py-3 ${
          isBot
            ? 'bg-white dark:bg-gray-700 border border-gray-100 dark:border-gray-600 shadow-sm text-gray-800 dark:text-gray-100 rounded-tl-sm'
            : 'bg-primary-600 text-white rounded-tr-sm'
        }`}
      >
        <p className="text-sm whitespace-pre-wrap leading-relaxed">
          {message.content.split('**').map((part, i) =>
            i % 2 === 1 ? <strong key={i}>{part}</strong> : part
          )}
        </p>
        {message.created_at && (
          <p className={`text-xs mt-1.5 ${isBot ? 'text-gray-400 dark:text-gray-500' : 'text-primary-200'}`}>
            {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        )}
      </div>
      {!isBot && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-600 flex items-center justify-center">
          <User size={16} className="text-gray-600 dark:text-gray-300" />
        </div>
      )}
    </div>
  )
}
