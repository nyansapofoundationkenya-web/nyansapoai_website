// instrumentation-client.ts  (project root, or src/ if your app uses a src folder)
// Requires Next.js 15.3+. On older versions, mount <BotIdClient /> in app/layout.tsx instead.
import { initBotId } from 'botid/client/core'

// Every route that calls checkBotId() MUST be listed here, with the same method.
// A route missing from this list is treated as a bot.
initBotId({
  protect: [
    { path: '/api/contact', method: 'POST' },
    { path: '/api/getstarted', method: 'POST' },
    { path: '/api/form-token', method: 'GET' },
  ],
})