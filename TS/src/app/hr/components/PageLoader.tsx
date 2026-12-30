import { useEffect, useState } from 'react'
import '../candidates/candidates.css'

/** True until the page's data has loaded once. Later loads keep the page on screen. */
export const useFirstLoad = (loading: boolean) => {
  const [first, setFirst] = useState(true)
  useEffect(() => { if (!loading) setFirst(false) }, [loading])
  return first && loading
}

/** Fills the page while its data loads, so no empty lists or zeros are shown. */
const PageLoader = ({ label }: { label: string }) => (
  <div className="hrc hrc-page-loader" role="status"><span />{label}</div>
)

export default PageLoader
