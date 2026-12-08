import useBSStepper from '@/hooks/useBSStepper'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Container } from 'react-bootstrap'
import {
  FaArrowLeft, FaCheck, FaCheckCircle, FaClock, FaFileAlt, FaImage, FaLightbulb, FaListUl,
  FaPhotoVideo, FaPlayCircle, FaQuestionCircle, FaRegCircle,
} from 'react-icons/fa'
import './CreateCourseForm.css'
import Step1 from './Step1'
import Step2 from './Step2'
import Step4 from './Step4'
import { useNotificationContext } from '@/context/useNotificationContext'
import { useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { useAuthContext } from '@/context/useAuthContext'

type VideoUpload = {
  videos: File
  description: string
  caseStudy?: {
    title: string
    description: string
    inputExample: string
    expectedOutput: string
    boilerplate: string
  } | null

  // ✅ NEW
  status?: 'pending' | 'uploading' | 'success' | 'failed'
  progress?: number
  s3Key?: string
}


type UploadVideoPayload = {
  video: string
  description: string
  caseStudy?: {
    title: string
    description: string
    inputExample: string
    expectedOutput: string
    boilerplate: string
  } | null
}

type CourseFormData = {
  title: string
  shortDescription: string
  category: string[]
  level: string[]
  language: string[]
  isFeatured: boolean
  duration: string
  totalLectures: string
  courseType: 'free' | 'paid'
  courseStatus: 'active' | 'coming-soon'
  price: string
  discountPrice: string
  description: string
  image: File | null
  videoUrl: { url: string; description: string }[]
  videos: VideoUpload[]
  previewVideo: File | null // ✅ ADD
  previewVideoUrl?: string | null
  addFAQ: { question: string; answer: string }[]
  features: string[]
  quizFile: File | null
}

const CreateCourseForm = () => {
  const baseURL = import.meta.env.VITE_API_BASE_URL
  const { user } = useAuthContext()
  const token = user?.token
  const stepperRef = useRef<HTMLDivElement | null>(null)
  const stepperInstance = useBSStepper(stepperRef)
  const { showNotification } = useNotificationContext()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  // ADD STATE
  const [uploadedVideoCount, setUploadedVideoCount] = useState<number>(0)
  const [uploadProgress, setUploadProgress] = useState<number>(0)
  const [formData, setFormData] = useState<CourseFormData>({
    title: '',
    shortDescription: '',
    category: [],
    level: [],
    language: [],
    isFeatured: false,
    duration: '',
    totalLectures: '',
    courseType: 'free',
    courseStatus: 'active',
    price: '',
    discountPrice: '',
    description: '',
    image: null,
    videoUrl: [],
    videos: [],
    previewVideo: null, // ✅ ADD
    previewVideoUrl: null, // ✅ ADD
    addFAQ: [],
    features: [],
    quizFile: null,
  })
  const [courseId, setCourseId] = useState<string | null>(null)

  // ── Which step is showing. "show.bs-stepper" fires synchronously with the 0-based index.
  const [activeStep, setActiveStep] = useState(0)
  const [maxVisited, setMaxVisited] = useState(0)
  useEffect(() => {
    const el = stepperRef.current
    if (!el) return
    const onShow = (e: Event) => {
      const i = (e as CustomEvent).detail?.indexStep ?? 0
      setActiveStep(i)
      setMaxVisited((m) => Math.max(m, i))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    el.addEventListener('show.bs-stepper', onShow)
    return () => el.removeEventListener('show.bs-stepper', onShow)
  }, [])


  useEffect(() => {
    if (!stepperInstance) return
    stepperInstance.to(2)
    stepperInstance.to(1)
    // that warm-up jump isn't a real visit
    setActiveStep(0)
    setMaxVisited(0)
  }, [stepperInstance])

  const redirectUser = () => {
    const redirectLink = searchParams.get('redirectTo')
    if (redirectLink) navigate(redirectLink)
    else navigate('/instructor/edit-profile')
  }

  const uploadToS3WithProgress = (
    file: File,
    options: {
      courseTitle: string
      assetType: 'video' | 'image' | 'preview' | 'quiz'
    },
    onProgress: (percent: number) => void,
  ): Promise<string> => {
    return new Promise(async (resolve, reject) => {
      try {
        // 1️⃣ Get presigned POST (NEW PAYLOAD)
        const { data } = await axios.post(`${baseURL}/s3/presign/course`, {
          fileName: file.name,
          fileType: file.type,
          courseTitle: options.courseTitle,
          assetType: options.assetType,
        })

        // 2️⃣ Build form data
        const formData = new FormData()
        Object.entries(data.fields).forEach(([k, v]) => {
          formData.append(k, v as string)
        })
        formData.append('file', file)

        // 3️⃣ Upload with progress
        const xhr = new XMLHttpRequest()
        xhr.open('POST', data.uploadUrl)

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const percent = Math.round((e.loaded / e.total) * 100)
            onProgress(percent)
          }
        }

        xhr.onload = () => {
          if (xhr.status === 204 || xhr.status === 201) {
            resolve(data.key) // ✅ S3 KEY with auto folder
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`))
          }
        }

        xhr.onerror = () => reject(new Error('Upload failed'))

        xhr.send(formData)
      } catch (err) {
        reject(err)
      }
    })
  }

  const createCourseOnly = async (
    imageKey: string | null,
    previewKey: string | null,
    quizKey: string | null
  ) => {
    const res = await axios.post(
      `${baseURL}/courses`,
      {
        title: formData.title,
        shortDescription: formData.shortDescription,
        category: formData.category,
        level: formData.level,
        language: formData.language,
        isFeatured: formData.isFeatured,
        duration: formData.duration,
        totalLectures: formData.totalLectures,
        courseType: formData.courseType,
        courseStatus: formData.courseStatus,
        price: formData.price,
        discountPrice: formData.discountPrice,
        description: formData.description,
        image: imageKey,
        previewVideo: previewKey,
        quizKey,
        videoUrl: formData.videoUrl,
        addFAQ: formData.addFAQ,
        features: formData.features,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )

    return res.data.course._id
  }

  const uploadSingleLessonVideo = async (
    video: VideoUpload,
    index: number,
    courseId: string
  ) => {
    try {
      setFormData(prev => {
        const list = [...prev.videos]
        list[index].status = 'uploading'
        return { ...prev, videos: list }
      })

      const s3Key = await uploadToS3WithProgress(
        video.videos,
        { courseTitle: formData.title, assetType: 'video' },
        (percent) => {
          setFormData(prev => {
            const list = [...prev.videos]
            list[index].progress = percent
            return { ...prev, videos: list }
          })
        }
      )
      await axios.post(
        `${baseURL}/courses/${courseId}/video`,
        {
          key: s3Key,
          description: video.description,
          caseStudy: video.caseStudy || null,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      setFormData(prev => {
        const list = [...prev.videos]
        list[index].status = 'success'
        list[index].s3Key = s3Key
        return { ...prev, videos: list }
      })

      setUploadedVideoCount(c => c + 1)
      return true
    } catch {
      setFormData(prev => {
        const list = [...prev.videos]
        list[index].status = 'failed'
        return { ...prev, videos: list }
      })
      return false
    }
  }
  const uploadLessonVideosSequentially = async (courseId: string) => {
    for (let i = 0; i < formData.videos.length; i++) {
      const v = formData.videos[i]
      if (v.status === 'success') continue

      const ok = await uploadSingleLessonVideo(v, i, courseId)
      if (!ok) break
    }
  }

  const retryFailedVideos = async () => {
    if (!courseId) return
    await uploadLessonVideosSequentially(courseId)
  }




  const handleSubmit = async () => {
    try {

      if (courseId) {
        showNotification({
          message: 'Course already created. Use Retry if needed.',
          variant: 'info',
        })
        return
      }

      if (!courseId) {
        setUploadedVideoCount(0)
      }

      setUploadProgress(0)

      // 1️⃣ Upload image
      let imageKey = null
      if (formData.image) {
        imageKey = await uploadToS3WithProgress(
          formData.image,
          { courseTitle: formData.title, assetType: 'image' },
          setUploadProgress
        )
      }

      // 2️⃣ Upload preview video
      let previewKey = null
      if (formData.previewVideo) {
        previewKey = await uploadToS3WithProgress(
          formData.previewVideo,
          { courseTitle: formData.title, assetType: 'preview' },
          setUploadProgress
        )
      }

      // 3️⃣ Upload quiz
      let quizKey = null
      if (formData.quizFile) {
        quizKey = await uploadToS3WithProgress(
          formData.quizFile,
          { courseTitle: formData.title, assetType: 'quiz' },
          setUploadProgress
        )
      }

      // 4️⃣ Create course FIRST
      const createdCourseId = await createCourseOnly(imageKey, previewKey, quizKey)
      setCourseId(createdCourseId)


      // 5️⃣ Upload lesson videos SEQUENTIALLY
      await uploadLessonVideosSequentially(createdCourseId)

      showNotification({ message: 'Course created successfully', variant: 'success' })
      navigate('/instructor/manage-course')
    } catch (err) {
      showNotification({ message: 'Upload failed', variant: 'danger' })
    }
  }


  // ── Live summary for the side panel
  const imageUrl = useMemo(() => (formData.image ? URL.createObjectURL(formData.image) : null), [formData.image])
  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl) }, [imageUrl])
  const plainDescription = (formData.description || '').replace(/<[^>]*>/g, '').trim()
  const lessonCount = (formData.videos?.length || 0) + (formData.videoUrl?.length || 0)
  const checklist = [
    { label: 'Course title', done: !!formData.title.trim(), step: 0 },
    { label: 'Short description', done: !!formData.shortDescription.trim(), step: 0 },
    { label: 'Category & level', done: formData.category.length > 0 && formData.level.length > 0, step: 0 },
    { label: 'Full description', done: plainDescription.length > 0, step: 0 },
    { label: 'Thumbnail image', done: !!formData.image, step: 1 },
    { label: 'At least one lesson', done: lessonCount > 0, step: 1 },
  ]
  const doneCount = checklist.filter((c) => c.done).length
  // A step gets a tick only when its required items are filled (step 3 has none — visiting counts).
  const stepComplete = (i: number) => {
    const items = checklist.filter((c) => c.step === i)
    return items.length ? items.every((c) => c.done) : i <= maxVisited && i < activeStep
  }
  const readyPct = Math.round((doneCount / checklist.length) * 100)
  const priceLabel = formData.courseType === 'free'
    ? 'Free'
    : formData.discountPrice
      ? `₹${formData.discountPrice}`
      : formData.price ? `₹${formData.price}` : 'Paid'

  const STEPS = [
    { target: '#step-1', icon: FaFileAlt, title: 'Course details', hint: 'Title, category, pricing' },
    { target: '#step-2', icon: FaPhotoVideo, title: 'Media & lessons', hint: 'Thumbnail and lesson videos' },
    { target: '#step-4', icon: FaListUl, title: 'Extras & publish', hint: 'FAQs, features, quiz' },
  ]

  return (
    <section className="ccx">
      <Container className="ccx-container">
        {/* ── Page header ── */}
        <div className="ccx-header">
          <div>
            <button type="button" className="ccx-back" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>
              <FaArrowLeft size={11} /> Back
            </button>
            <h1>Create a new course</h1>
            <p>Three short steps. Everything is saved together when you submit on the last step.</p>
          </div>
          <div className="ccx-header-progress" title="Required items completed">
            <div className="ccx-ring" style={{ ['--p' as any]: readyPct }}><span>{readyPct}%</span></div>
            <div><strong>{doneCount} of {checklist.length}</strong><small>essentials done</small></div>
          </div>
        </div>

        <div id="stepper" ref={stepperRef} className="bs-stepper ccx-stepper">
          {/* ── Step bar ── */}
          <div className="bs-stepper-header ccx-steps" role="tablist">
            {STEPS.map((s, i) => {
              const Icon = s.icon
              const state = i === activeStep ? 'is-active' : stepComplete(i) ? 'is-done' : i <= maxVisited ? 'is-visited' : ''
              return (
                <Fragment key={s.target}>
                  {i > 0 && <span className={`ccx-step-line${i <= activeStep ? ' is-filled' : ''}`} aria-hidden="true" />}
                  <div className={`step ccx-step ${state}`} data-target={s.target}>
                    <button type="button" className="step-trigger ccx-step-btn">
                      <span className="ccx-step-icon">{state === 'is-done' && i !== activeStep ? <FaCheck size={13} /> : <Icon size={14} />}</span>
                      <span className="ccx-step-text">
                        <small>Step {i + 1}</small>
                        <strong>{s.title}</strong>
                        <em>{s.hint}</em>
                      </span>
                    </button>
                  </div>
                </Fragment>
              )
            })}
          </div>

          <div className="ccx-layout">
            {/* ── Form ── */}
            <div className="ccx-main">
              <div className="bs-stepper-content">
                <Step1 stepperInstance={stepperInstance} formData={formData} setFormData={setFormData} />
                <Step2 stepperInstance={stepperInstance} formData={formData} setFormData={setFormData} />
                <Step4
                  stepperInstance={stepperInstance}
                  formData={formData}
                  setFormData={setFormData}
                  handleSubmit={handleSubmit}
                  retryFailedVideos={retryFailedVideos}
                  uploadProgress={uploadProgress}
                  uploadedVideoCount={uploadedVideoCount}
                />
              </div>
            </div>

            {/* ── Live summary ── */}
            <aside className="ccx-side">
              <div className="ccx-card ccx-preview">
                <div className="ccx-thumb">
                  {imageUrl ? <img src={imageUrl} alt="" /> : <span><FaImage size={22} /><small>Thumbnail preview</small></span>}
                  <b className={`ccx-price${formData.courseType === 'free' ? ' is-free' : ''}`}>{priceLabel}</b>
                </div>
                <div className="ccx-preview-body">
                  <h4 className={formData.title ? '' : 'is-empty'}>{formData.title || 'Your course title'}</h4>
                  <p className={formData.shortDescription ? '' : 'is-empty'}>
                    {formData.shortDescription || 'A one-line summary students will see on the course card.'}
                  </p>
                  <div className="ccx-tags">
                    {[...formData.category, ...formData.level, ...formData.language].slice(0, 5).map((t) => <span key={t}>{t}</span>)}
                    {formData.courseStatus === 'coming-soon' && <span className="is-soon">Coming soon</span>}
                  </div>
                  <div className="ccx-stats">
                    <div><FaPlayCircle size={12} /><b>{lessonCount}</b><small>Lessons</small></div>
                    <div><FaClock size={12} /><b>{formData.duration || '—'}</b><small>Duration</small></div>
                    <div><FaQuestionCircle size={12} /><b>{formData.addFAQ.length}</b><small>FAQs</small></div>
                  </div>
                </div>
              </div>

              <div className="ccx-card">
                <div className="ccx-card-head">
                  <strong>Before you submit</strong>
                  <span>{doneCount}/{checklist.length}</span>
                </div>
                <div className="ccx-bar"><span style={{ width: `${readyPct}%` }} /></div>
                <ul className="ccx-check">
                  {checklist.map((c) => (
                    <li key={c.label} className={c.done ? 'is-done' : ''}>
                      {c.done ? <FaCheckCircle size={13} /> : <FaRegCircle size={13} />}
                      <span>{c.label}</span>
                      {!c.done && <button type="button" onClick={() => stepperInstance?.to(c.step + 1)}>Add</button>}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ccx-card ccx-tip">
                <FaLightbulb size={14} />
                <p>Once submitted, the course is reviewed for quality. If it’s approved, it goes live and you’ll get an email.</p>
              </div>
            </aside>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default CreateCourseForm
