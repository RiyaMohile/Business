
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Download,
  ImagePlus,
  Images,
  Loader2,
  MapPin,
  Search,
  Upload,
  Trash2,
  FileText,
  X,
  Pencil,
Save,
} from "lucide-react";
import { useRouter } from "next/navigation";

interface PostMedia {
  _id?: string;
  mediaName: string;
  mediaUrl: string;
  mediaPath?: string;
  isDeleted?: boolean;
}

interface PostItem {
  _id: string;
  postId: string;
  topic: string;
  description?: string;
  category?: string;
  area?: string;
  city?: string;
  address?: string | {
    city?: string;
    cityName?: string;
    area?: string;
    street?: string;
    state?: string;
    country?: string;
    pinCode?: string;
  };
  addressDetails?: {
    name?: string;
    city?: string;
    area?: string;
    street?: string;
    state?: string;
    country?: string;
    pinCode?: string;
  };
  price?: {
    currency?: string;
    amount?: number;
    priceType?: string;
  };
  color?: string;
  idealFor?: string;
  inventory?: Array<{ size: string; stock: number }>;
  totalStock?: number;
  status?: string;
  createdAt?: string;
  media: PostMedia[];
}

interface DeletedPostImage {
  postMongoId: string;
  postId: string;
  topic: string;
  imageId: string;
  mediaName: string;
  mediaUrl: string;
  mediaPath?: string;
  isDeleted: boolean;
}

interface VerificationFile {
  fileName: string;
  fileUrl: string;
  filePath: string;
}

interface VerificationDocument {
  _id: string;
  status: "PENDING" | "REJECTED";
  legalProof?: {
    proofType: string;
    legaldocument?: VerificationFile;
  };
  addressProof?: {
    proofType: string;
    customType?: string;
    addressdocument?: VerificationFile;
  };
  submittedAt?: string;
  rejectionReason?: string;
}

export default function PostManagementPage() {
  const router = useRouter();

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [city, setCity] = useState("");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [uploadingPostId, setUploadingPostId] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<
    Record<string, File[]>
  >({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [verifications, setVerifications] = useState<
  VerificationDocument[]
>([]);

const [verificationLoading, setVerificationLoading] = useState(false);

const [deletingDocument, setDeletingDocument] = useState("");

const [deletingImage, setDeletingImage] = useState("");
const [deletingActiveImage, setDeletingActiveImage] = useState("");

const [showDocuments, setShowDocuments] = useState(false);
const [deletedImages, setDeletedImages] = useState<DeletedPostImage[]>([]);
const [deletedImagesLoading, setDeletedImagesLoading] = useState(false);
const [showDeletedImages, setShowDeletedImages] = useState(false);

const [editingPostId, setEditingPostId] = useState("");
const [editName, setEditName] = useState("");
const [editDescription, setEditDescription] = useState("");
const [savingPost, setSavingPost] = useState("");

  
const fetchPosts = useCallback(async () => {
  try {
    setLoading(true);
    setError("");
    setSuccess("");

    const url = new URL(
      "http://localhost:5000/v2/api/post/all-posts"
    );

    if (city.trim()) {
      url.searchParams.set("city", city.trim());
    }

    const token = localStorage.getItem("token");

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: token
        ? { Authorization: `Bearer ${token}` }
        : {},
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.message || `Failed to fetch posts: ${response.status}`
      );
    }

    const fetchedPosts: PostItem[] = Array.isArray(data?.posts)
      ? data.posts
      : Array.isArray(data?.data?.posts)
        ? data.data.posts
        : [];

    // Keep only posts having exactly one active image.
    // Show posts having at least one active image.
const filteredPosts = fetchedPosts.filter((post) => {
  const activeMedia = Array.isArray(post.media)
    ? post.media.filter(
        (media) =>
          media.isDeleted !== true &&
          typeof media.mediaUrl === "string" &&
          media.mediaUrl.trim() !== ""
      )
    : [];

  return activeMedia.length > 0;
});

    console.log(
  "Posts received:",
  fetchedPosts.map((post) => ({
    postId: post.postId,
    topic: post.topic,
    area: post.area,
    address: post.address,
    addressDetails: post.addressDetails,
    city:
      post.addressDetails?.city ||
      (typeof post.address === "object" ? post.address?.city : undefined),
  }))
);

    setPosts(filteredPosts);
  } catch (err: unknown) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to fetch posts. Please check the API."
    );
  } finally {
    setLoading(false);
  }
}, [city]);

const fetchDeletedImages = useCallback(async () => {
  try {
    setDeletedImagesLoading(true);
    setError("");

    const token = localStorage.getItem("token");
    if (!token) {
      throw new Error("Please login as admin.");
    }

    const response = await fetch(
      "http://localhost:5000/v2/api/post/deleted-images",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Failed to fetch deleted images.");
    }

    const images = Array.isArray(result.images)
      ? result.images
      : Array.isArray(result.data?.images)
        ? result.data.images
        : [];

    setDeletedImages(images);
  } catch (error) {
    console.error("FETCH DELETED IMAGES ERROR:", error);
    setError(
      error instanceof Error ? error.message : "Unable to fetch deleted images."
    );
  } finally {
    setDeletedImagesLoading(false);
  }
}, []);

const fetchVerifications = useCallback(async () => {
  try {
    setVerificationLoading(true);

    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please login as admin.");
    }

    const response = await fetch(
      "http://localhost:5000/v1/api/business-verification/admin/deletable-documents",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Failed to fetch verification documents"
      );
    }

    setVerifications(result.data || []);
  } catch (error) {
    console.error("FETCH VERIFICATIONS ERROR:", error);

    setError(
      error instanceof Error
        ? error.message
        : "Unable to fetch verification documents"
    );
  } finally {
    setVerificationLoading(false);
  }
}, []);


  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  useEffect(() => {
  fetchVerifications();
}, [fetchVerifications]);

  
const handleFileChange = (
  postId: string,
  fileList: FileList | null
) => {
  if (!fileList || fileList.length === 0) return;

  const newFiles = Array.from(fileList);

  if (newFiles.some((file) => !file.type.startsWith("image/"))) {
    setError("Please select image files only.");
    return;
  }

  const existingFiles = selectedFiles[postId] || [];
  const combinedFiles = [...existingFiles, ...newFiles];

  if (combinedFiles.length > 3) {
    setError("You can select a maximum of 3 images per upload.");
    return;
  }

  setError("");

  setSelectedFiles((previous) => ({
    ...previous,
    [postId]: combinedFiles,
  }));
};


  
const handleUpload = async (postId: string) => {
  if (!postId || postId === "undefined") {
    setError("Post custom ID is missing from the API response.");
    return;
  }

  const files = selectedFiles[postId] || [];

  if (files.length === 0) {
    setError("Please select at least one image.");
    return;
  }

  try {
    setError("");
    setSuccess("");
    setUploadingPostId(postId);

    const formData = new FormData();

    files.forEach((file) => {
      formData.append("media", file);
    });

    const token = localStorage.getItem("token");

    const response = await fetch(
      `http://localhost:5000/v1/api/admin-access/posts/${encodeURIComponent(postId)}/media`,
      {
        method: "POST",
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
        body: formData,
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Image upload failed.");
    }

    setSuccess(result.message || "Images uploaded successfully.");

    setSelectedFiles((previous) => ({
      ...previous,
      [postId]: [],
    }));

    await fetchPosts();
  } catch (err: unknown) {
    setError(
      err instanceof Error ? err.message : "Image upload failed."
    );
  } finally {
    setUploadingPostId("");
  }
};


  const downloadImage = async (
  media: PostMedia,
  postId: string
) => {
  try {
    setError("");

    if (!media._id) {
      throw new Error("Image ID is missing.");
    }

    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please log in as an admin.");
    }

    const response = await fetch(
      `http://localhost:5000/v2/api/post/posts/${encodeURIComponent(postId)}/media/${encodeURIComponent(media._id)}/download`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(
        data?.message || "Image download failed."
      );
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = objectUrl;
    link.download = media.mediaName || `${postId}-image`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch (error) {
    console.error("Image download error:", error);

    setError(
      error instanceof Error
        ? error.message
        : "Image download failed."
    );
  }
};

  const visiblePosts = posts.filter((post) => {
  const query = search.trim().toLowerCase();

  if (!query) return true;

  return (
    post.postId?.toLowerCase().includes(query) ||
    post.topic?.toLowerCase().includes(query) ||
    post.category?.toLowerCase().includes(query)
  );
});

  // Pagination is applied after search filtering.
  const totalPages = Math.max(1, Math.ceil(visiblePosts.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedPosts = visiblePosts.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, city, pageSize]);

  const handleDeleteDocument = async (
  verificationId: string,
  documentType: "legalProof" | "addressProof"
) => {
  const confirmed = window.confirm(
    `Are you sure you want to permanently delete this ${documentType} document? This action cannot be undone.`
  );

  if (!confirmed) return;

  const key = `${verificationId}-${documentType}`;

  try {
    setDeletingDocument(key);
    setError("");
    setSuccess("");

    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please login as admin.");
    }

    const response = await fetch(
      `http://localhost:5000/v1/api/business-verification/admin/${encodeURIComponent(
        verificationId
      )}/document/${documentType}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Document deletion failed"
      );
    }

    setSuccess(result.message || "Document permanently deleted.");

    // Refresh verification records
    await fetchVerifications();
  } catch (error) {
    console.error("DELETE DOCUMENT ERROR:", error);

    setError(
      error instanceof Error
        ? error.message
        : "Unable to delete document"
    );
  } finally {
    setDeletingDocument("");
  }
};
const handleEditPost = (post: PostItem) => {
  setEditingPostId(post.postId);
  setEditName(post.topic || "");
  setEditDescription(post.description || "");
  setError("");
  setSuccess("");
};

const handleUpdatePostDetails = async (postId: string) => {
  if (!editName.trim()) {
    setError("Post name cannot be empty.");
    return;
  }

  try {
    setSavingPost(postId);
    setError("");
    setSuccess("");

    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please login as admin.");
    }

    const response = await fetch(
      `http://localhost:5000/v2/api/post/${encodeURIComponent(postId)}/details`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim(),
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Post details update failed.");
    }

    setSuccess(result.message || "Post details updated successfully.");
    setEditingPostId("");
    setEditName("");
    setEditDescription("");

    await fetchPosts();
  } catch (error) {
    setError(
      error instanceof Error
        ? error.message
        : "Unable to update post details."
    );
  } finally {
    setSavingPost("");
  }
};


const handleAdminDeleteImage = async (
  post: PostItem,
  media: PostMedia
) => {
  if (!post._id || !media._id) {
    setError("Post ID or image ID is missing.");
    return;
  }

  const confirmed = window.confirm(
    `Are you sure you want to delete "${media.mediaName}"?`
  );

  if (!confirmed) return;

  const key = `${post._id}-${media._id}`;

  try {
    setDeletingActiveImage(key);
    setError("");
    setSuccess("");

    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please login as admin.");
    }

    const response = await fetch(
      `http://localhost:5000/v2/api/post/admin-delete-media/${encodeURIComponent(
        post._id
      )}/${encodeURIComponent(media._id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Image deletion failed."
      );
    }

    setSuccess(
      result.message || "Image deleted successfully."
    );

    // Refresh posts to remove deleted image from active list
    await fetchPosts();

  } catch (error) {
    console.error("ADMIN DELETE IMAGE ERROR:", error);

    setError(
      error instanceof Error
        ? error.message
        : "Unable to delete image."
    );
  } finally {
    setDeletingActiveImage("");
  }
};

const handlePermanentDeleteImage = async (image: DeletedPostImage) => {
  if (!image.postMongoId || !image.imageId) {
    setError("Post MongoDB ID or image ID is missing.");
    return;
  }

  const confirmed = window.confirm(
    `Permanently delete "${image.mediaName}" from Firebase Storage and database? This cannot be undone.`
  );

  if (!confirmed) return;

  const key = `${image.postMongoId}-${image.imageId}`;

  try {
    setDeletingImage(key);
    setError("");
    setSuccess("");

    const token = localStorage.getItem("token");
    if (!token) {
      throw new Error("Please login as admin.");
    }

    const response = await fetch(
      `http://localhost:5000/v2/api/post/admin/deleted-images/${encodeURIComponent(
        image.postMongoId
      )}/${encodeURIComponent(image.imageId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Permanent image deletion failed.");
    }

    setSuccess(result.message || "Image permanently deleted.");
    await fetchDeletedImages();
    await fetchPosts();
  } catch (error) {
    console.error("PERMANENT IMAGE DELETE ERROR:", error);
    setError(
      error instanceof Error
        ? error.message
        : "Unable to permanently delete image."
    );
  } finally {
    setDeletingImage("");
  }
};

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* HEADER */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => router.push("/adminAccess/management")}
              className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-purple-700"
            >
              <ArrowLeft size={17} />
              Back to Management
            </button>

            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Post Management
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              View posts, filter by city, download images and upload multiple images.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
  <div className="flex h-12 items-center gap-2 rounded-xl border border-purple-100 bg-white px-4 shadow-sm">
    <Images className="text-purple-600" size={20} />
    <span className="text-sm font-semibold text-slate-700">
      {visiblePosts.length} Posts
    </span>
  </div>

  <button
    type="button"
    onClick={() => {
      setShowDocuments(true);
      fetchVerifications();
    }}
    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
  >
    <Trash2 size={17} />
    Delete Documents
  </button>

  <button
    type="button"
    onClick={() => {
      setShowDeletedImages(true);
      fetchDeletedImages();
    }}
    className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-rose-800"
  >
    <Images size={17} />
    Deleted Images
  </button>
</div>
        </div>

        

        {/* FILTERS */}
        <div className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_1.5fr_auto] md:items-end">
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Filter by city
            </label>

            <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-purple-500">
              <MapPin size={18} className="shrink-0 text-slate-400" />

              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") fetchPosts();
                }}
                placeholder="Enter city, e.g. Indore"
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Search posts
            </label>

            <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-purple-500">
              <Search size={18} className="shrink-0 text-slate-400" />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search post ID, topic or category"
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={fetchPosts}
            disabled={loading}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Search size={17} />
            )}
            Apply Filter
          </button>
        </div>

        {/* MESSAGES */}
        {error && (
          <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {success && (
          <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <span>{success}</span>
            <button
              type="button"
              onClick={() => setSuccess("")}
              aria-label="Dismiss success"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* LOADING */}
        {loading && posts.length === 0 && (
          <div className="flex min-h-52 items-center justify-center gap-3 text-sm text-slate-500">
            <Loader2 className="animate-spin" size={22} />
            Loading posts...
          </div>
        )}

        {/* EMPTY STATE */}
        {!loading && visiblePosts.length === 0 && !error && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-16 text-center">
            <Images className="mx-auto mb-4 text-slate-400" size={40} />
            <h2 className="font-semibold text-slate-800">
              No posts found
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Try another city or search term. Posts without active images are not shown.
            </p>
          </div>
        )}


{/* DELETED IMAGES */}
{showDeletedImages && (
  <section className="mb-8 overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-100 p-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Trash2 className="text-red-600" size={21} />
          Deleted Images
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Images marked with media.isDeleted = true. Permanently delete them from Firebase Storage and the database.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <span className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {deletedImages.length} Images
        </span>
        <button
          type="button"
          onClick={() => setShowDeletedImages(false)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          <X size={16} />
          Close
        </button>
      </div>
    </div>

    {deletedImagesLoading ? (
      <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
        <Loader2 className="animate-spin" size={20} />
        Loading deleted images...
      </div>
    ) : deletedImages.length === 0 ? (
      <div className="p-10 text-center">
        <Images className="mx-auto mb-3 text-slate-300" size={36} />
        <p className="font-semibold text-slate-700">No deleted images found</p>
      </div>
    ) : (
      <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {deletedImages.map((image) => {
          const deleteKey = `${image.postMongoId}-${image.imageId}`;

          return (
            <div
              key={deleteKey}
              className="overflow-hidden rounded-xl border border-red-200 bg-white"
            >
              {image.mediaUrl ? (
                <a
                  href={image.mediaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block aspect-square bg-slate-100"
                >
                  <img
                    src={image.mediaUrl}
                    alt={image.mediaName || image.topic || "Deleted post image"}
                    className="h-full w-full object-cover opacity-80"
                    loading="lazy"
                  />
                </a>
              ) : (
                <div className="flex aspect-square items-center justify-center bg-slate-100 text-xs text-slate-400">
                  Image unavailable
                </div>
              )}

              <div className="space-y-2 p-3">
                <p className="truncate text-sm font-semibold text-slate-800" title={image.mediaName}>
                  {image.mediaName || "Deleted image"}
                </p>
                <p className="truncate text-xs text-slate-500" title={`${image.topic} (${image.postId})`}>
                  {image.topic || "Untitled post"} · {image.postId}
                </p>
                <button
                  type="button"
                  onClick={() => handlePermanentDeleteImage(image)}
                  disabled={deletingImage === deleteKey}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {deletingImage === deleteKey ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Trash2 size={14} />
                  )}
                  {deletingImage === deleteKey ? "Deleting..." : "Permanently Delete"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </section>
)}

{/* VERIFICATION DOCUMENTS */}
{showDocuments && (
<section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
  <div>
    <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
      <FileText className="text-purple-600" size={21} />
      Verification Documents
    </h2>

    <p className="mt-1 text-sm text-slate-500">
      Manage pending and rejected verification documents.
    </p>
  </div>

  <div className="flex items-center gap-2">
    <span className="rounded-lg bg-purple-50 px-3 py-2 text-sm font-semibold text-purple-700">
      {verifications.length} Records
    </span>

    <button
      type="button"
      onClick={() => setShowDocuments(false)}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
    >
      <X size={16} />
      Close
    </button>
  </div>
</div>

  {verificationLoading ? (
    <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
      <Loader2 className="animate-spin" size={20} />
      Loading verification documents...
    </div>
  ) : verifications.length === 0 ? (
    <div className="p-10 text-center">
      <FileText className="mx-auto mb-3 text-slate-300" size={35} />
      <p className="font-semibold text-slate-700">
        No pending or rejected documents found
      </p>
    </div>
  ) : (
    <div className="divide-y divide-slate-100">
      {verifications.map((verification) => (
        <div key={verification._id} className="space-y-4 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-800">
                Verification ID
              </p>

              <p className="mt-1 break-all text-xs text-slate-500">
                {verification._id}
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                verification.status === "PENDING"
                  ? "bg-amber-100 text-amber-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {verification.status}
            </span>
          </div>

          {/* LEGAL PROOF */}
          {verification.legalProof?.legaldocument && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">

              <div className="flex min-w-0 items-center gap-3">
                <div className="rounded-lg bg-purple-50 p-3">
                  <FileText className="text-purple-600" size={22} />
                </div>

                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">
                    Legal Proof
                  </p>

                  <p className="text-xs text-slate-500">
                    {verification.legalProof.proofType}
                  </p>

                  <p className="mt-1 truncate text-xs text-slate-500">
                    {verification.legalProof.legaldocument.fileName}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={verification.legalProof.legaldocument.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  View
                </a>

                <button
                  type="button"
                  onClick={() =>
                    handleDeleteDocument(
                      verification._id,
                      "legalProof"
                    )
                  }
                  disabled={
                    deletingDocument ===
                    `${verification._id}-legalProof`
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {deletingDocument ===
                  `${verification._id}-legalProof` ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Trash2 size={14} />
                  )}

                  Delete Legal Proof
                </button>
              </div>
            </div>
          )}

          {/* ADDRESS PROOF */}
          {verification.addressProof?.addressdocument && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">

              <div className="flex min-w-0 items-center gap-3">
                <div className="rounded-lg bg-blue-50 p-3">
                  <FileText className="text-blue-600" size={22} />
                </div>

                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">
                    Address Proof
                  </p>

                  <p className="text-xs text-slate-500">
                    {verification.addressProof.proofType}
                    {verification.addressProof.customType
                      ? ` - ${verification.addressProof.customType}`
                      : ""}
                  </p>

                  <p className="mt-1 truncate text-xs text-slate-500">
                    {verification.addressProof.addressdocument.fileName}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={verification.addressProof.addressdocument.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  View
                </a>

                <button
                  type="button"
                  onClick={() =>
                    handleDeleteDocument(
                      verification._id,
                      "addressProof"
                    )
                  }
                  disabled={
                    deletingDocument ===
                    `${verification._id}-addressProof`
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {deletingDocument ===
                  `${verification._id}-addressProof` ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Trash2 size={14} />
                  )}

                  Delete Address Proof
                </button>
              </div>
            </div>
          )}

        </div>
      ))}
    </div>
  )}
</section>
)}
        {/* POST LIST */}
        <div className="space-y-6">
          {paginatedPosts.map((post) => {
            const activeMedia = (post.media || []).filter(
              (media) =>
                media.isDeleted !== true &&
                Boolean(media.mediaUrl)
            );

            const files = selectedFiles[post.postId] || [];
            const isUploading = uploadingPostId === post.postId;

            return (
              <section
                key={post._id || post.postId}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                {/* POST DETAILS */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">
                        {post.topic || "Untitled Post"}
                      </h2>

                      <span className="rounded-md bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-700">
                        {post.postId}
                      </span>
                    </div>

                    {post.description && (
                      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                        {post.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                      {post.category && (
                        <span>Category: {post.category}</span>
                      )}

                      {typeof post.price?.amount === "number" && (
                        <span>
                          Price: {post.price.currency || "₹"}{post.price.amount}
                          {post.price.priceType ? ` (${post.price.priceType})` : ""}
                        </span>
                      )}

                      {post.color && <span>Color: {post.color}</span>}
                      {post.idealFor && <span>Ideal for: {post.idealFor}</span>}
                      {typeof post.totalStock === "number" && (
                        <span>Total stock: {post.totalStock}</span>
                      )}
                      {post.status && <span>Status: {post.status}</span>}

                      <span className="inline-flex items-center gap-1">
                        <MapPin size={14} />
                        {post.addressDetails?.city ||
                          (typeof post.address === "object" ? post.address?.city : undefined) ||
                          post.city ||
                          post.area ||
                          post.addressDetails?.area ||
                          (typeof post.address === "object" ? post.address?.area : undefined) ||
                          "City not provided by API"}
                      </span>
                      {(post.addressDetails?.area || post.addressDetails?.street ||
                        (typeof post.address === "object" && (post.address?.area || post.address?.street))) && (
                        <span>
                          Address: {[post.addressDetails?.street || (typeof post.address === "object" ? post.address?.street : ""), post.addressDetails?.area || (typeof post.address === "object" ? post.address?.area : ""), post.addressDetails?.state || (typeof post.address === "object" ? post.address?.state : "")].filter(Boolean).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>

                 <div className="flex shrink-0 flex-wrap items-center gap-2">
  <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">
    {activeMedia.length} Active Images
  </span>

  <button
    type="button"
    onClick={() =>
      editingPostId === post.postId
        ? setEditingPostId("")
        : handleEditPost(post)
    }
    className="inline-flex items-center gap-2 rounded-lg border border-purple-200 bg-white px-3 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-50"
  >
    <Pencil size={14} />
    {editingPostId === post.postId ? "Cancel Edit" : "Edit Details"}
  </button>
</div>
                </div>
                {/* EDIT POST NAME AND DESCRIPTION */}
{editingPostId === post.postId && (
  <div className="border-b border-purple-100 bg-purple-50/40 p-5">
    <div className="grid gap-4">

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Post Name
        </label>

        <input
          type="text"
          value={editName}
          onChange={(event) => setEditName(event.target.value)}
          placeholder="Enter post name"
          maxLength={150}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-purple-500"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Description
        </label>

        <textarea
          value={editDescription}
          onChange={(event) => setEditDescription(event.target.value)}
          placeholder="Enter post description"
          rows={4}
          className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-purple-500"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => handleUpdatePostDetails(post.postId)}
          disabled={savingPost === post.postId}
          className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
        >
          {savingPost === post.postId ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Save size={16} />
          )}

          {savingPost === post.postId ? "Saving..." : "Save Changes"}
        </button>
      </div>

    </div>
  </div>
)}

                {/* IMAGE GRID */}
                <div className="p-5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {activeMedia.map((media, index) => (
                      <div
                        key={media._id || `${post.postId}-${index}`}
                        className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                      >
                        <a
                          href={media.mediaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block aspect-square overflow-hidden bg-slate-100"
                        >
                          <img
                            src={media.mediaUrl}
                            alt={media.mediaName || post.topic}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            loading="lazy"
                          />
                        </a>

                        <div className="p-2">
                          <p
                            className="truncate text-xs font-medium text-slate-700"
                            title={media.mediaName}
                          >
                            {media.mediaName || `Image ${index + 1}`}
                          </p>

                          <div className="mt-2 grid grid-cols-2 gap-2">

  {/* DOWNLOAD BUTTON */}
  <button
    type="button"
    onClick={() => downloadImage(media, post.postId)}
    className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-600 hover:border-purple-200 hover:text-purple-700"
  >
    <Download size={14} />
    Download
  </button>

  {/* ADMIN DELETE BUTTON */}
  <button
    type="button"
    onClick={() => handleAdminDeleteImage(post, media)}
    disabled={
      deletingActiveImage === `${post._id}-${media._id}`
    }
    className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-2 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
  >
    {deletingActiveImage === `${post._id}-${media._id}` ? (
      <Loader2 size={14} className="animate-spin" />
    ) : (
      <Trash2 size={14} />
    )}

    {deletingActiveImage === `${post._id}-${media._id}`
      ? "Deleting..."
      : "Delete"}
  </button>

</div>
                        </div>
                      </div>
                    ))}
                  </div>

{/* MULTIPLE IMAGE UPLOAD */}
                  <div className="mt-6 rounded-xl border border-dashed border-purple-200 bg-purple-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                          <ImagePlus size={18} className="text-purple-600" />
                          Add Images to This Post
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          Select multiple images. Maximum 3 per upload.
                        </p>
                      </div>

                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-700 hover:bg-purple-50">
                        <Upload size={16} />
                        Choose Images

                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(event) => {
                            const chosen = event.target.files;

                            if (chosen && chosen.length > 3) {
                              setError("Select a maximum of 3 images per upload.");
                              event.target.value = "";
                              return;
                            }

                            handleFileChange(post.postId, chosen);
                            event.target.value = "";
                          }}
                        />
                      </label>
                    </div>

                    {files.length > 0 && (
  <div className="mt-4 rounded-xl border border-purple-100 bg-white p-3">
    <div className="mb-3 flex items-center justify-between">
      <p className="text-sm font-semibold text-slate-800">
        Selected Images ({files.length})
      </p>

      <button
        type="button"
        onClick={() =>
          setSelectedFiles((previous) => ({
            ...previous,
            [post.postId]: [],
          }))
        }
        className="text-xs font-medium text-red-600 hover:text-red-700"
      >
        Remove all
      </button>
    </div>

    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      
{files.map((file, index) => (
  <div
    key={`${file.name}-${file.lastModified}-${index}`}
    className="relative overflow-hidden rounded-lg border border-slate-200"
  >
    <div className="relative aspect-square bg-slate-100">
      <img
        src={URL.createObjectURL(file)}
        alt={file.name}
        className="h-full w-full object-cover"
      />

      {/* Remove Image Button - Top Right */}
      <button
        type="button"
        aria-label={`Remove ${file.name}`}
        onClick={() =>
          setSelectedFiles((previous) => ({
            ...previous,
            [post.postId]: (previous[post.postId] || []).filter(
              (_, fileIndex) => fileIndex !== index
            ),
          }))
        }
        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-red-600 shadow-md hover:bg-red-50"
      >
        <X size={17} />
      </button>
    </div>

    {/* Image Name */}
    <div className="p-2">
      <p
        className="truncate text-xs text-slate-600"
        title={file.name}
      >
        {file.name}
      </p>
    </div>
  </div>
))}

    </div>

    <div className="mt-4 flex justify-end">
      <button
        type="button"
        onClick={() => handleUpload(post.postId)}
        disabled={isUploading}
        className="flex items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
      >
        {isUploading ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <Upload size={16} />
        )}
        {isUploading ? "Uploading..." : "Upload Images"}
      </button>
    </div>
  </div>
)}
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        {/* PAGINATION */}
        {visiblePosts.length > 0 && (
          <div className="mt-6 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <span>
                Showing {(safeCurrentPage - 1) * pageSize + 1}–
                {Math.min(safeCurrentPage * pageSize, visiblePosts.length)} of {visiblePosts.length} posts
              </span>
              <label className="flex items-center gap-2">
                <span>Per page</span>
                <select
                  value={pageSize}
                  onChange={(event) => setPageSize(Number(event.target.value))}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 outline-none focus:border-purple-500"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={safeCurrentPage === 1}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="min-w-20 text-center text-sm text-slate-600">
                Page {safeCurrentPage} of {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={safeCurrentPage >= totalPages}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
