import { useState } from 'react'
import { Modal } from 'react-bootstrap'
import { BsPlusCircle, BsXLg } from 'react-icons/bs'

const AddToQuestion = ({ onAddFAQ }: { onAddFAQ: (faq: { question: string; answer: string }) => void }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const canSave = !!question.trim() && !!answer.trim()

  const close = () => {
    setIsOpen(false)
    setQuestion('')
    setAnswer('')
  }

  const handleSave = () => {
    if (!canSave) return
    onAddFAQ({ question: question.trim(), answer: answer.trim() })
    close()
  }

  return (
    <>
      <button type="button" className="ccm-open-btn" onClick={() => setIsOpen(true)}>
        <BsPlusCircle /> Add question
      </button>
      <Modal show={isOpen} onHide={close} centered contentClassName="ccx-modal" backdropClassName="ccm-blur">
        <div className="ccm-head">
          <div>
            <h5>Add an FAQ</h5>
            <p>A question students often ask, and its answer.</p>
          </div>
          <button type="button" className="ccm-x" onClick={close} aria-label="Close"><BsXLg /></button>
        </div>
        <Modal.Body className="ccm-body">
          <form onSubmit={(e) => { e.preventDefault(); handleSave() }}>
            <label className="ccm-label" htmlFor="faq-q">Question</label>
            <input
              id="faq-q"
              className="form-control"
              type="text"
              autoFocus
              maxLength={200}
              placeholder="e.g. Do I need any prior experience?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <label className="ccm-label mt-3" htmlFor="faq-a">Answer</label>
            <textarea
              id="faq-a"
              className="form-control"
              rows={4}
              maxLength={1000}
              placeholder="e.g. No — the course starts from the basics."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
            />
            <small className="ccm-hint">{answer.length}/1000</small>
          </form>
        </Modal.Body>
        <div className="ccm-foot">
          <span />
          <button type="button" className="ccm-btn ghost" onClick={close}>Cancel</button>
          <button type="button" className="ccm-btn primary" onClick={handleSave} disabled={!canSave}>Save FAQ</button>
        </div>
      </Modal>
    </>
  )
}

export default AddToQuestion
