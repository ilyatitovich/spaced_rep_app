import { Settings } from 'lucide-react'
import { useEffect, useState, useRef, useCallback } from 'react'
import { toast } from 'react-hot-toast'
import { useSearchParams } from 'react-router'

import {
  AddCardScreen,
  Button,
  CardDetailsScreen,
  TestButton,
  TestScreen,
  LevelRow,
  LevelScreen,
  Week,
  BackButton,
  Header,
  Screen,
  TopicSettingsScreen
} from '@/components'
import { analytics, getToday, LEVELS } from '@/lib'
import { Topic, Card, type Day } from '@/models'
import {
  getTopicById,
  getCardsByTopicAndLevel,
  subscribeSyncData
} from '@/services'

const EMPTY_WEEK: Array<Day | null> = Array(7).fill(null)

interface TopicPageProps {
  isOpen: boolean
  topicId: string
  onClose: () => void
}

export default function TopicScreen({
  isOpen,
  topicId,
  onClose
}: TopicPageProps) {
  const [topic, setTopic] = useState<Topic | null>(null)
  const [levelCounts, setLevelCounts] = useState<Record<number, number>>({})
  const [levelCards, setLevelCards] = useState<Card[]>([])

  const contentRef = useRef<HTMLDivElement>(null)

  const [searchParams, setSearchParams] = useSearchParams()
  const isAddingCard = searchParams.get('addCard') === 'true'
  const isTest = searchParams.get('test') === 'true'
  const levelId = searchParams.get('levelId') ?? ''
  const cardId = searchParams.get('cardId') ?? ''
  const isSettingsOpen = searchParams.get('topicSettings') === 'true'

  // Data events (local edits, sync pulls) refresh in place; only a topic change
  // or leaving test mode scrolls back to the top.
  const fetchTopic = useCallback(
    async (resetScroll = false): Promise<void> => {
      try {
        const { topic, levelCounts } = await getTopicById(topicId)
        setTopic(topic)
        setLevelCounts(levelCounts)
        const contentEl = contentRef.current
        if (resetScroll && contentEl) {
          contentEl.scrollTop = 0
        }
      } catch (error) {
        console.error('Failed to fetch topic:', error)
        if (
          error instanceof Error &&
          error.message === `Topic with ID ${topicId} not found`
        ) {
          setTopic(null)
          toast.error('This topic was deleted')
          onClose()
        }
      }
    },
    [topicId, onClose]
  )

  const fetchLevelCards = useCallback(async (): Promise<void> => {
    if (!topicId || !levelId) {
      setLevelCards([])
      return
    }
    try {
      const cards = await getCardsByTopicAndLevel(topicId, Number(levelId))
      setLevelCards(cards)
    } catch (error) {
      console.error('Failed to fetch level cards:', error)
    }
  }, [topicId, levelId])

  useEffect(() => {
    if (!topicId) return

    void fetchTopic(true)
  }, [topicId, isTest, fetchTopic])

  useEffect(() => {
    let cancelled = false

    if (!topicId || !levelId) {
      setLevelCards([])
      return
    }

    void getCardsByTopicAndLevel(topicId, Number(levelId))
      .then(cards => {
        if (!cancelled) setLevelCards(cards)
      })
      .catch(error => {
        if (!cancelled) console.error('Failed to fetch level cards:', error)
      })

    return () => {
      cancelled = true
    }
  }, [topicId, levelId])

  useEffect(() => {
    if (!isOpen || !topicId) return
    return subscribeSyncData(() => {
      void fetchTopic()
      void fetchLevelCards()
    })
  }, [isOpen, topicId, fetchTopic, fetchLevelCards])

  const handleOpenAddCard = (): void => {
    setSearchParams(prev => {
      const params = new URLSearchParams(prev)
      params.set('addCard', 'true')
      return params
    })
  }

  const handleAddCard = (card: { level: number; card: Card }): void => {
    setLevelCounts(prev => ({
      ...prev,
      [card.level]: (prev[card.level] ?? 0) + 1
    }))
    if (levelId && Number(levelId) === card.level) {
      setLevelCards(prev => [...prev, card.card])
    }
  }

  const handleDeleteCards = (cards: Card[]): void => {
    setLevelCards(cards)
    setLevelCounts(prev => ({
      ...prev,
      [Number(levelId)]: cards.length
    }))
  }

  const handleMoveCards = (
    remaining: Card[],
    moved: Card[],
    toLevel: number
  ): void => {
    setLevelCards(remaining)
    setLevelCounts(prev => ({
      ...prev,
      [Number(levelId)]: remaining.length,
      [toLevel]: (prev[toLevel] ?? 0) + moved.length
    }))
  }

  return (
    <>
      <Screen isOpen={isOpen}>
        <Header>
          <BackButton />
          <span>{topic?.title}</span>
          <Button
            ariaLabel="Topic settings"
            onClick={() =>
              setSearchParams(prev => {
                const params = new URLSearchParams(prev)
                params.set('topicSettings', 'true')
                return params
              })
            }
          >
            <Settings />
          </Button>
        </Header>

        {topic && (
          <div ref={contentRef} className="h-[92dvh] p-4 pb-30 overflow-y-auto">
            {topic.isArchived ? (
              <div className="opacity-40 pointer-events-none">
                <Week week={EMPTY_WEEK} />
              </div>
            ) : (
              <Week week={topic.week} />
            )}

            <div className="flex items-center justify-between mt-10 py-2">
              <span className="font-bold">Levels</span>
              <Button onClick={handleOpenAddCard}>Add Cards</Button>
            </div>

            <ul>
              {LEVELS.map(level => (
                <LevelRow
                  key={level}
                  levelId={level}
                  cardsNumber={levelCounts[level] ?? 0}
                  onLevelOpen={() =>
                    setSearchParams(prev => {
                      const params = new URLSearchParams(prev)
                      params.set('levelId', String(level))
                      return params
                    })
                  }
                />
              ))}
            </ul>

            {!topic.isArchived && !topic.week[getToday()]?.isDone && (
              <TestButton
                todayLevels={topic.week[getToday()]!.todayLevels}
                onClick={() => {
                  analytics.testStarted()
                  setSearchParams(prev => {
                    const params = new URLSearchParams(prev)
                    params.set('test', 'true')
                    return params
                  })
                }}
              />
            )}
          </div>
        )}
      </Screen>

      {topic && (
        <>
          <AddCardScreen
            isOpen={isAddingCard}
            topicId={topicId}
            onAdd={handleAddCard}
            onCardsImport={async () => {
              await fetchTopic()
              await fetchLevelCards()
            }}
          />
          <TestScreen isOpen={!isAddingCard && isTest} topic={topic} />

          <LevelScreen
            isOpen={levelId !== ''}
            levelId={levelId}
            isDone={
              (topic.week[getToday()]?.isDone ?? false) &&
              (topic.week[getToday()]?.todayLevels ?? []).includes(
                Number(levelId)
              )
            }
            cards={levelCards}
            startDate={topic.pivot}
            onDeleteCards={handleDeleteCards}
            onMoveCards={handleMoveCards}
          />
          <CardDetailsScreen
            isOpen={!!cardId}
            cards={levelCards}
            cardId={cardId}
            onDeleteCards={handleDeleteCards}
            onMoveCards={handleMoveCards}
          />

          <TopicSettingsScreen
            isOpen={isSettingsOpen}
            topic={topic}
            onClose={onClose}
          />
        </>
      )}
    </>
  )
}
