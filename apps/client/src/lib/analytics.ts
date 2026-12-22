import posthog from './posthog'

export const analytics = {
  appOpened: () => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in navigator &&
        (navigator as Navigator & { standalone?: boolean }).standalone === true)
    posthog.capture('app_opened', {
      display_mode: isStandalone ? 'standalone' : 'browser'
    })
  },
  topicCreated: () => {
    posthog.capture('topic_created')
  },
  topicDeleted: () => {
    posthog.capture('topic_deleted')
  },
  cardCreated: (properties: {
    creation_method: 'manual'
    status: 'new' | 'draft'
  }) => posthog.capture('card_created', properties),

  cardsImported: (properties: { cards_count: number; source: 'anki' }) =>
    posthog.capture('cards_imported', properties),

  testStarted: () => {
    posthog.capture('test_started')
  },
  testCompleted: (properties: { cards_count: number }) =>
    posthog.capture('test_completed', properties)
}
