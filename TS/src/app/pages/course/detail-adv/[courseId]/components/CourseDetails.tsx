import { Alert, Button, Card, CardBody, CardHeader, Col, Container, Modal, ProgressBar, Row } from 'react-bootstrap'
import { FaGlobe, FaSignal, FaStar, FaUserGraduate, FaPlay, FaClock, FaCheck, FaCheckCircle, FaChartBar, FaChartLine } from 'react-icons/fa'
import CourseDescription from './CourseDescription'
import Curriculum from './Curriculum'
import VideoPlayer from './VideoPlayer'
import PricingAndTags from './PricingAndTags'
import { CSSProperties, SetStateAction, useEffect, useRef, useState } from 'react'
import { useAuthContext } from '@/context/useAuthContext'
import { isMainSiteHost } from '@/utils/tenantHost'
import TakeQuiz from './TakeQuiz'
import { Accordion } from "react-bootstrap";
import { FaQuestionCircle } from "react-icons/fa";

interface CourseDetailsProps {
  course: any | null
  loading: boolean
}

interface QuizResult {
  score: number
  total: number
}

const Faqs: React.FC<CourseDetailsProps> = ({ course }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  if (!course?.addFAQ?.length) return null;

  return (
    <Card className="mt-4 border-0 shadow-lg bg-dark text-light rounded-4">
      {/* HEADER */}
      <div
        className="px-4 py-3 border-bottom"
        style={{
          background: "#12121c",
          borderColor: "rgba(255,255,255,0.08)",
        }}
      >
        <div className="d-flex align-items-center">
          <FaQuestionCircle className="me-2 text-info" size={20} />
          <h5 className="mb-0 fw-bold">Interview Questions & Answers</h5>
        </div>
      </div>

      {/* SCROLLABLE BODY */}
      <Card.Body
        className="p-4 faq-scroll"
        style={{
          maxHeight: "400px",   // 👈 FIXED HEIGHT
          overflowY: "auto",
        }}
      >
        {course.addFAQ.map((faq: any, index: number) => {
          const isOpen = openIndex === index;

          return (
            <div
              key={faq._id || index}
              className="mb-3 rounded-3"
              style={{
                background: "#1e1e2f",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            >
              <div
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="p-3 d-flex justify-content-between align-items-center"
                style={{ cursor: "pointer" }}
              >
                <span className="fw-semibold text-info">
                  {faq.question}
                </span>
                <span style={{ fontSize: "18px" }}>
                  {isOpen ? "−" : "+"}
                </span>
              </div>

              {isOpen && (
                <div className="px-3 pb-3 text-light" style={{ fontSize: "0.95rem" }}>
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </Card.Body>
    </Card>
  );
};

const CourseDetails: React.FC<CourseDetailsProps> = ({ course, loading }) => {
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const { user } = useAuthContext()
  const token = user?.token
  // College students must watch the lessons; eklav.in students can move freely
  const noSkipping = user?.role === 'student' && !isMainSiteHost()

  const allVideos = course?.videos?.length ? course.videos : course?.videoUrl?.length ? course.videoUrl : []
  const [selectedVideo, setSelectedVideo] = useState(allVideos.length ? allVideos[0] : null)
  const [videoProgressMap, setVideoProgressMap] = useState<Record<string, number>>({})
  const [progressLoaded, setProgressLoaded] = useState(false)
  const [currentProgressPercent, setCurrentProgressPercent] = useState(0)
  const [completedVideos, setCompletedVideos] = useState<string[]>([])
  const totalVideos = allVideos.length

  // Quiz questions are optional: only offer the quiz when the admin has added some
  const hasQuiz = Array.isArray(course?.quiz) && course.quiz.length > 0

  // quiz state
  const [showQuiz, setShowQuiz] = useState(false)
  const [quizScore, setQuizScore] = useState<QuizResult | null>(null)
  const [quizWarning, setQuizWarning] = useState('')
  const [timer, setTimer] = useState('30:00')
  const [secondsLeft, setSecondsLeft] = useState(1800)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [caseStudyMap, setCaseStudyMap] = useState<Record<string, boolean>>({});

  const [playerNonce, setPlayerNonce] = useState(0)
  const selId = String(selectedVideo?._id || selectedVideo?.url || '')
  const selProgress = videoProgressMap[selId] || 0
  const playerKey = `${String(selectedVideo?._id || selectedVideo?.url || 'no-video')}:${playerNonce}`

  const UNLOCK_COMPLETE_AT = 95

  // Progress batching setup
  const pendingProgressRef = useRef<{ videoId: string; percent: number } | null>(null)
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const flushProgress = async () => {
    const pending = pendingProgressRef.current
    if (!pending || !token || !course?._id) return
    pendingProgressRef.current = null
    const { videoId, percent } = pending

    const total = allVideos.length || 1
    const completed = Object.values(videoProgressMap).filter((p) => p >= 95).length
    const courseProgress = (completed / total) * 100

    try {
      await fetch(`${baseURL}/userProgress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          videoId,
          courseId: String(course._id),
          progress: percent,
          courseProgress,
        }),
      })
    } catch {
      /* ignore network errors */
    }
  }

  useEffect(() => {
    flushTimerRef.current = setInterval(flushProgress, 10000)
    return () => {
      if (flushTimerRef.current) clearInterval(flushTimerRef.current)
      flushProgress()
    }
  }, [token, course?._id])

  const handleVideoProgress = (video: any, percent: number) => {
    const videoId = String(video._id)
    if (!videoId) return
    setVideoProgressMap((prev) => {
      // Replaying a lesson never lowers its progress (the server keeps the highest too)
      if (percent < 100 && percent - (prev[videoId] || 0) < 0.5) return prev
      return { ...prev, [videoId]: percent }
    })
    pendingProgressRef.current = { videoId, percent }
  }

  const handleVideoComplete = async (video: any) => {
    await handleVideoProgress(video, 100)
    await flushProgress()

    const videoId = String(video._id)
    if (!videoId || completedVideos.includes(videoId)) return
    setCompletedVideos((prev) => [...prev, videoId])
  }

  useEffect(() => {
    const fetchProgress = async () => {
      if (!course || !token) return;
      try {
        const res = await fetch(`${baseURL}/userProgress/${course._id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();

        if (data.progress) {
          setVideoProgressMap(data.progress);
        }

        if (data.caseStudies) {
          setCaseStudyMap(
            Object.fromEntries(Object.entries(data.caseStudies))
          );
        }
      } catch (err) {
        console.error('Failed to load course progress:', err)
      } finally {
        setProgressLoaded(true)
      }
    };
    fetchProgress()
  }, [course?._id, token])

  useEffect(() => {
    const completed = Object.entries(videoProgressMap)
      .filter(([, p]) => p >= UNLOCK_COMPLETE_AT)
      .map(([videoId]) => videoId)
    setCompletedVideos(completed)
    const percent = (completed.length / (totalVideos || 1)) * 100
    setCurrentProgressPercent(percent)
  }, [videoProgressMap, totalVideos])

  // Quiz timer
  useEffect(() => {
    if (!showQuiz) return
    let seconds = 1800
    setSecondsLeft(seconds)
    intervalRef.current = setInterval(() => {
      seconds--
      setSecondsLeft(seconds)
      const min = Math.floor(seconds / 60)
      const sec = seconds % 60
      setTimer(`${min}:${sec.toString().padStart(2, '0')}`)
      if (seconds === 600) setQuizWarning('⏳ Only 10 minutes left!')
      if (seconds <= 0) {
        if (intervalRef.current) clearInterval(intervalRef.current)
        setQuizWarning("⏰ Time's up! Submitting your quiz.")
      }
    }, 1000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [showQuiz])

  useEffect(() => {
    if (!course?._id || !token) return
    const fetchQuizResult = async () => {
      try {
        const res = await fetch(`${baseURL}/courses/${course._id}/quiz/result`, {
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        })
        if (res.ok) {
          const data = await res.json()
          setQuizScore(data)
        }
      } catch (err) {
        console.error('Failed to fetch quiz result:', err)
      }
    }
    fetchQuizResult()
  }, [course?._id, token])

  const handleSelectVideo = (video: any, opts?: { force?: boolean }) => {
    const nextId = String(video?._id || video?.url || '')
    const currId = String(selectedVideo?._id || selectedVideo?.url || '')

    // Always update the selected video
    setSelectedVideo(video)
    setPlayerNonce((n) => n + 1)

    // Scroll to video player
    setTimeout(() => {
      const videoPlayerContainer = document.getElementById('main-video-player')
      if (videoPlayerContainer) {
        const offsetTop = videoPlayerContainer.offsetTop - 80
        window.scrollTo({
          top: offsetTop,
          behavior: 'smooth',
        })
      }
    }, 150)
  }

  const handleQuizClick = () => setShowQuiz(true)
  const handleCloseQuiz = () => setShowQuiz(false)
  const handleQuizResult = (scoreData: SetStateAction<QuizResult | null>) => {
    setQuizScore(scoreData)
    setShowQuiz(false)
  }

  const formatDuration = (duration: string) => {
    if (!duration) return '--:--'
    return duration
  }

  // The lesson list sits beside the video, so it takes the video's height
  const videoCardRef = useRef<HTMLDivElement>(null)
  const [videoHeight, setVideoHeight] = useState(0)
  useEffect(() => {
    const el = videoCardRef.current
    if (!el) return
    const observer = new ResizeObserver(() => setVideoHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="bg-light min-vh-100 py-4">
      <Container>
        <Row>
          {/* Main Content - Left Side */}
          <Col lg={8} className="mb-4">
            {/* Video Player */}
            <div id="main-video-player" className="video-player-anchor">
              <Card ref={videoCardRef} className="mb-4">
                <CardBody className="p-0">
                  {/* The player must know what was watched before it can tell what is ahead */}
                  {(!noSkipping || progressLoaded) && <VideoPlayer
                    noSkipping={noSkipping}
                    key={`player-${playerKey}`}
                    video={{ ...selectedVideo, progress: selProgress }}
                    onVideoComplete={() => handleVideoComplete(selectedVideo)}
                    onProgress={(percent) => handleVideoProgress(selectedVideo, percent)}
                  />}
                </CardBody>
              </Card>
            </div>

            {/* Video Info */}
            <Card className="mb-4">
              <CardBody>
                <h4 className="mb-3">{selectedVideo?.title || course?.title}</h4>
                <div className="d-flex flex-wrap gap-3 align-items-center text-muted mb-3">
                  <p className="text-muted mb-0">Title : {selectedVideo?.description || course?.shortDescription}</p>
                  <small className="text-success fw-bold">{Math.round(selProgress)}% watched</small>
                </div>
              </CardBody>
            </Card>

            {/* Course Info */}
            <div className="d-flex flex-wrap gap-2 mb-4">
              <span className="badge bg-primary">
                <FaStar className="me-1" /> 4.5/5.0
              </span>
              <span className="badge bg-success">
                <FaUserGraduate className="me-1" /> 12k Enrolled
              </span>
              <span className="badge bg-info">
                <FaSignal className="me-1" /> {course?.level}
              </span>
              <span className="badge bg-secondary">
                <FaGlobe className="me-1" /> {course?.language}
              </span>
            </div>

            {/* Course Description */}
            <CourseDescription course={course} loading={false} />

            {/* Pricing & Tags */}
            <PricingAndTags courseId={course?._id} />

            {/* FAQs */}
            <Faqs course={course} loading={false} />
          </Col>

          {/* Sidebar - Right Side */}
          <Col lg={4}>
            <div>
              {/* Curriculum */}
              <Card className="mb-4 course-content-card" style={{ '--video-height': `${videoHeight}px` } as CSSProperties}>
                <CardHeader className="course-content-head">
                  <div className="d-flex justify-content-between align-items-center w-100">
                    {/* Left side - Curriculum with progress */}
                    <div className="d-flex align-items-center gap-3">
                      <div className={`course-ring${currentProgressPercent >= 100 ? ' is-done' : ''}`} role="img" aria-label={`${Math.floor(currentProgressPercent)}% complete`}>
                        <svg viewBox="0 0 48 48" width="48" height="48">
                          <circle cx="24" cy="24" r="21" />
                          <circle className="value" cx="24" cy="24" r="21" pathLength={100} strokeDasharray={`${Math.min(100, currentProgressPercent)} 100`} />
                        </svg>
                        <span>{currentProgressPercent >= 100 ? <FaCheck size={15} /> : `${Math.floor(currentProgressPercent)}%`}</span>
                      </div>
                      <div>
                        <h6>Course Content</h6>
                        <small>
                          {currentProgressPercent >= 100 ? `All ${totalVideos} lessons completed` : `${completedVideos.length} of ${totalVideos} lessons completed`}
                        </small>
                      </div>
                    </div>

                    {/* Right side - Quiz button */}
                    {hasQuiz && <div>
                      {currentProgressPercent === 100 ? (
                        quizScore ? (
                          (quizScore.score / quizScore.total) * 100 >= 80 ? (
                            <Button variant="success" disabled size="sm" className="px-3">
                              <FaCheckCircle className="me-1" />
                              Passed
                            </Button>
                          ) : (
                            <Button variant="warning" onClick={handleQuizClick} size="sm" className="px-3">
                              Retake
                            </Button>
                          )
                        ) : (
                          <Button variant="light" onClick={handleQuizClick} size="sm" className="px-3">
                            Take Quiz
                          </Button>
                        )
                      ) : (
                        <Button variant="outline-light" disabled size="sm" className="px-3">
                          Quiz Locked
                        </Button>
                      )}
                    </div>}
                  </div>
                </CardHeader>
                <style>{`
                  .course-content-card { overflow: hidden; border: 1px solid #2a2a2a; border-radius: 12px; background: #0a0a0a; }
                  .course-content-card .course-content-head { padding: 1rem 1.25rem; background: #141414; border-bottom: 1px solid #2a2a2a; }
                  .course-content-head h6 { margin: 0 0 2px; color: #fff; font-size: 1rem; font-weight: 600; }
                  .course-content-head small { color: #9ca3af; font-size: 0.78rem; }
                  .course-content-list { min-height: 0; max-height: 400px; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #3f3f46 transparent; }
                  .course-content-list .curriculum-card { height: auto; }
                  @media (min-width: 992px) {
                    .course-content-card { height: max(var(--video-height), 320px); }
                    .course-content-list { flex: 1 1 0; max-height: none; }
                  }
                  .course-ring { position: relative; flex: 0 0 48px; width: 48px; height: 48px; }
                  .course-ring > svg { display: block; transform: rotate(-90deg); }
                  .course-ring circle { fill: none; stroke: #2a2a2a; stroke-width: 4; }
                  .course-ring circle.value { stroke: #ff7a00; transition: stroke-dasharray 0.4s ease; }
                  .course-ring span { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 0.72rem; font-weight: 700; }
                  .course-ring.is-done circle.value { stroke: #22c55e; }
                  .course-ring.is-done span { color: #22c55e; }
                `}</style>
                <CardBody className="p-0 course-content-list">
                  <Curriculum
                    videos={
                      course?.videos?.length
                        ? course.videos.map((v: any) => ({
                          ...v,
                          progress: videoProgressMap[String(v._id)] || 0,
                          caseStudyCompleted: caseStudyMap[v._id] || false,
                        }))
                        : course?.videoUrl || []
                    }
                    courseId={course._id}
                    token={token}
                    onSelectVideo={handleSelectVideo}
                    language={course?.language}
                  />
                </CardBody>
              </Card>

              {/* Course Stats */}
              <Card>
                <CardBody>
                  <h6 className="mb-3 d-flex align-items-center gap-2">
                    <FaChartLine className="text-primary" />
                    Course Stats
                  </h6>
                  <Row className="text-center">
                    <Col xs={4}>
                      <div className="h5 text-primary mb-1">{totalVideos}</div>
                      <small className="text-muted">Videos</small>
                    </Col>
                    <Col xs={4}>
                      <div className="h5 text-success mb-1">{completedVideos.length}</div>
                      <small className="text-muted">Completed</small>
                    </Col>
                    <Col xs={4}>
                      <div className="h5 text-warning mb-1">{Math.round(currentProgressPercent)}%</div>
                      <small className="text-muted">Progress</small>
                    </Col>
                  </Row>
                </CardBody>
              </Card>
            </div>
          </Col>
        </Row>

        {/* Quiz Modal */}
        <Modal show={showQuiz} onHide={handleCloseQuiz} backdrop="static" centered fullscreen>
          <Modal.Header closeButton className="bg-light">
            <Modal.Title>
              🎯 Course Quiz
              <span
                style={{
                  float: 'right',
                  fontSize: '0.9rem',
                  color: secondsLeft <= 600 ? 'red' : 'inherit',
                  fontWeight: secondsLeft <= 600 ? 'bold' : 'normal',
                }}>
                ⏱️ Time Left: {timer}
              </span>
            </Modal.Title>
          </Modal.Header>
          <Modal.Body style={{ backgroundColor: '#f8f9fa' }}>
            {quizWarning && (
              <Alert variant="warning" dismissible onClose={() => setQuizWarning('')} className="my-3">
                {quizWarning}
              </Alert>
            )}
            <TakeQuiz
              key={`quiz-${course?._id}-${showQuiz}`}
              courseId={course?._id}
              onQuizSubmit={handleQuizResult}
              setQuizWarning={setQuizWarning}
            />
          </Modal.Body>
        </Modal>
      </Container>

      {/* Add CSS for better scrolling */}
      <style>{`
        .video-player-anchor {
          scroll-margin-top: 80px;
        }
        
        #main-video-player {
          scroll-margin-top: 80px;
        }
        
        /* Smooth scrolling for curriculum */
        .curriculum-scroll {
          scrollbar-width: thin;
          scrollbar-color: #cbd5e0 #f7fafc;
        }
        
        .curriculum-scroll::-webkit-scrollbar {
          width: 8px;
        }
        
        .curriculum-scroll::-webkit-scrollbar-track {
          background: #f7fafc;
          border-radius: 4px;
        }
        
        .curriculum-scroll::-webkit-scrollbar-thumb {
          background: #cbd5e0;
          border-radius: 4px;
          border: 2px solid #f7fafc;
        }
        
        .curriculum-scroll::-webkit-scrollbar-thumb:hover {
          background: #a0aec0;
        }
          .faq-scroll {
        scrollbar-width: thin;
        scrollbar-color: #2f80ed #1e1e2f;
      }

      .faq-scroll::-webkit-scrollbar {
        width: 8px;
      }

      .faq-scroll::-webkit-scrollbar-track {
        background: #1e1e2f;
        border-radius: 8px;
      }

      .faq-scroll::-webkit-scrollbar-thumb {
        background: #2f80ed;
        border-radius: 8px;
      }

      .faq-scroll::-webkit-scrollbar-thumb:hover {
        background: #1c5fd4;
      }
      `}</style>
    </div>
  )
}

export default CourseDetails
