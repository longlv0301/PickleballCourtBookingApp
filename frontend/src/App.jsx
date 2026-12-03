import { Container } from 'react-bootstrap'
import { ToastContainer } from 'react-toastify'

function App() {
  return (
    <>
      <Container className="py-5">
        <h1 className="h3 mb-2">Hệ thống Quản lý Sân Pickleball</h1>
        <p className="text-muted mb-0">
          Đã cấu hình môi trường Frontend, Bootstrap 5, React Toastify và React DatePicker.
        </p>
      </Container>

      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
    </>
  )
}

export default App
