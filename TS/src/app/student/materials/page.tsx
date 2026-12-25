import { useState } from "react";
import { Modal } from "react-bootstrap";
import BookLibrary from "./components/BookLibrary";
import BookReaderFlip from "./components/BookReaderFlip";
import { booksMap } from "./components/data/booksMap";
import { coreBooksMap } from "./components/data/core/coreBooks";
import "./components/Materials.css"

const Materials = () => {
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const selectedBook = selectedBookId
    ? booksMap[selectedBookId] ?? coreBooksMap[selectedBookId] ?? null
    : null;

  const handleClose = () => {
    setMenuOpen(false);
    setSelectedBookId(null);
  };

  return (
    <>
      {/* Always show library */}
      <BookLibrary onSelectBook={setSelectedBookId} />

      {/* Modal for Book Reader */}
      <Modal
        show={!!selectedBook}
        onHide={handleClose}
        fullscreen
        backdrop="static"
        keyboard={false}
        dialogClassName="book-modal"
      >
        {/* hidden while the chapters sidebar is open: the sidebar has its own X */}
        <Modal.Header closeButton={!menuOpen} closeLabel="Close book" className="book-modal-header">
          <Modal.Title className="book-modal-title">
            {selectedBook?.title}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body className="book-modal-body p-0">
          {selectedBook && (
            <BookReaderFlip
              book={selectedBook}
              menuOpen={menuOpen}
              onMenuOpenChange={setMenuOpen}
            />
          )}
        </Modal.Body>

        {/* REMOVED the Modal.Footer - BookReaderFlip has its own footer */}
      </Modal>
    </>
  );
};

export default Materials;