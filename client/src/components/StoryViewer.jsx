import { BadgeCheck, X, MoreVertical } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { useAuth, useUser } from '@clerk/clerk-react'
import api from '../api/axios'
import toast from 'react-hot-toast'

const StoryViewer = ({ viewStory, setViewStory }) => {

    const { getToken } = useAuth()
    const { user } = useUser()

    const [progress, setProgress] = useState(0)

    useEffect(() => {
        let timer, progressInterval

        if (viewStory && viewStory.media_type !== 'video') {
            setProgress(0)

            const duration = 10000
            const step = 100
            let elapsed = 0

            progressInterval = setInterval(() => {
                elapsed += step
                setProgress((elapsed / duration) * 100)
            }, step)

            timer = setTimeout(() => {
                setViewStory(null)
            }, duration)
        }

        return () => {
            clearTimeout(timer)
            clearInterval(progressInterval)
        }
    }, [viewStory, setViewStory])

    const handleClose = () => setViewStory(null)

    // 🗑 DELETE STORY
    const handleDelete = async () => {
        try {
            const token = await getToken()

            await api.delete(`/api/story/delete/${viewStory._id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })

            toast.success("Story deleted")
            setViewStory(null)

        } catch (err) {
            toast.error("Delete failed")
        }
    }

    if (!viewStory) return null

    const renderContent = () => {
        switch (viewStory.media_type) {
            case 'image':
                return <img src={viewStory.media_url} alt="" className='max-w-full max-h-screen object-contain' />
            case 'video':
                return (
                    <video
                        onEnded={() => setViewStory(null)}
                        src={viewStory.media_url}
                        className='max-h-screen'
                        controls
                        autoPlay
                    />
                )
            case 'text':
                return (
                    <div className='w-full h-full flex items-center justify-center p-8 text-white text-2xl text-center'>
                        {viewStory.content}
                    </div>
                )
            default:
                return null
        }
    }

    return (
        <div
            className='fixed inset-0 h-screen z-110 flex items-center justify-center'
            style={{ backgroundColor: viewStory.media_type === 'text' ? viewStory.background_color : '#000' }}
        >

            {/* Progress Bar */}
            <div className='absolute top-0 left-0 w-full h-1 bg-gray-700'>
                <div className='h-full bg-white transition-all duration-100 linear' style={{ width: `${progress}%` }} />
            </div>

            {/* USER INFO */}
            <div className='absolute top-4 left-4 flex items-center space-x-3 p-2 px-4 sm:p-4 sm:px-8 backdrop-blur-2xl rounded bg-black/50'>
                <img src={viewStory.user?.profile_picture} alt="" className='size-7 sm:size-8 rounded-full object-cover border border-white' />
                <div className='text-white font-medium flex items-center gap-1.5'>
                    <span>{viewStory.user?.full_name}</span>
                    <BadgeCheck size={18} />
                </div>
            </div>

            {/* ✅ DELETE BUTTON (FIXED CONDITION) */}
            {viewStory.clerkId === user?.id && (
                <button
                    onClick={handleDelete}
                    className='absolute top-4 right-14 bg-black/60 p-2 rounded-full text-white z-50 hover:bg-red-600 transition'
                >
                    <MoreVertical size={20} />
                </button>
            )}

            {/* CLOSE BUTTON */}
            <button onClick={handleClose} className='absolute top-4 right-4 text-white'>
                <X className='w-8 h-8 hover:scale-110 transition cursor-pointer' />
            </button>

            {/* CONTENT */}
            <div className='max-w-[90vw] max-h-[90vh] flex items-center justify-center'>
                {renderContent()}
            </div>

        </div>
    )
}

export default StoryViewer
