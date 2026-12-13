/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { CreateDeckModal } from './components/CreateDeckModal';
import { DeckEditorModal } from './components/DeckEditorModal';
import { DecksView } from './components/DecksView';
import { Header } from './components/Header';
import { ImportDeckView } from './components/ImportDeckView';
import { MasteryView } from './components/MasteryView';
import { StudyView } from './components/StudyView';
import { useFlashcardStore } from './hooks/useFlashcardStore';
import { AppView, StudyTarget } from './types/flashcards';

export default function App() {
  const {
    decks,
    cards,
    reviewLogs,
    topics,
    topicStats,
    summary,
    createDeck,
    updateDeck,
    deleteDeck,
    addCardsToDeck,
    updateCard,
    deleteCard,
    resetDeckProgress,
    recordReview,
  } = useFlashcardStore();

  const [activeView, setActiveView] = useState<AppView>('decks');
  const [studyTarget, setStudyTarget] = useState<StudyTarget>({
    mode: 'all-due',
    includeAhead: false,
  });
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);

  const editingDeck = useMemo(
    () => decks.find((d) => d.id === editingDeckId) ?? null,
    [decks, editingDeckId],
  );

  const editingDeckCards = useMemo(
    () =>
      editingDeckId ? cards.filter((c) => c.deckId === editingDeckId) : [],
    [cards, editingDeckId],
  );

  const handleStudyAllDue = () => {
    setStudyTarget({
      mode: 'all-due',
      includeAhead: summary.dueCount === 0,
    });
    setActiveView('study');
  };

  const handleStudyDeck = (deckId: string, includeAhead = false) => {
    setStudyTarget({ mode: 'deck', id: deckId, includeAhead });
    setActiveView('study');
  };

  const handleStudyTopic = (topic: string, includeAhead = false) => {
    setStudyTarget({ mode: 'topic', id: topic, includeAhead });
    setActiveView('study');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'study' && studyTarget.mode === 'all-due') {
            setStudyTarget({
              mode: 'all-due',
              includeAhead: summary.dueCount === 0,
            });
          }
          setActiveView(view);
        }}
        onOpenNewDeck={() => setIsCreateModalOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'decks' && (
          <DecksView
            decks={decks}
            cards={cards}
            topics={topics}
            summary={summary}
            onStudyAllDue={handleStudyAllDue}
            onStudyDeck={handleStudyDeck}
            onEditDeck={(deckId) => setEditingDeckId(deckId)}
            onDeleteDeck={deleteDeck}
            onOpenNewDeck={() => setIsCreateModalOpen(true)}
            onOpenImport={() => setActiveView('import')}
          />
        )}

        {activeView === 'study' && (
          <StudyView
            decks={decks}
            cards={cards}
            topics={topics}
            target={studyTarget}
            onChangeTarget={setStudyTarget}
            onRecordReview={recordReview}
            onExitStudy={() => setActiveView('decks')}
            onOpenMastery={() => setActiveView('mastery')}
          />
        )}

        {activeView === 'mastery' && (
          <MasteryView
            topicStats={topicStats}
            decks={decks}
            cards={cards}
            reviewLogs={reviewLogs}
            summary={summary}
            onStudyTopic={handleStudyTopic}
          />
        )}

        {activeView === 'import' && (
          <ImportDeckView
            decks={decks}
            existingTopics={topics}
            onCreateDeckWithCards={createDeck}
            onAddCardsToDeck={addCardsToDeck}
            onDoneNavigateToStudy={(deckId) => handleStudyDeck(deckId, false)}
          />
        )}
      </main>

      {isCreateModalOpen && (
        <CreateDeckModal
          existingTopics={topics}
          onClose={() => setIsCreateModalOpen(false)}
          onCreate={(deckInput, initialCards) => {
            const created = createDeck(deckInput, initialCards);
            setEditingDeckId(created.id);
            setActiveView('decks');
          }}
        />
      )}

      {editingDeck && (
        <DeckEditorModal
          deck={editingDeck}
          cards={editingDeckCards}
          existingTopics={topics}
          onClose={() => setEditingDeckId(null)}
          onUpdateDeck={updateDeck}
          onAddCards={addCardsToDeck}
          onUpdateCard={updateCard}
          onDeleteCard={deleteCard}
          onResetProgress={resetDeckProgress}
          onStudyDeck={(deckId) => handleStudyDeck(deckId, false)}
        />
      )}
    </div>
  );
}
