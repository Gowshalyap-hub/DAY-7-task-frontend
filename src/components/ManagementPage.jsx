import { useCallback, useEffect, useRef, useState } from "react";
import API from "../servies/api.js";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

async function requestRecords(endpoint) {
    const response = await API.get(endpoint);
    return response.data;
}

function validateImage(file) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        return "Choose a JPG, PNG, or WEBP image.";
    }

    if (file.size > MAX_IMAGE_SIZE) {
        return "Image size must be 5 MB or less.";
    }

    return "";
}

function getRequestError(error) {
    if (error.response?.data?.message) {
        return error.response.data.message;
    }

    if (error.response?.status === 502 || error.response?.status === 504) {
        return "Backend is unavailable. Check the MongoDB connection in mongodb_creation/.env, then restart the backend.";
    }

    if (error.response) {
        return `Backend request failed (${error.response.status}). Check the backend logs.`;
    }

    if (error.request) {
        return "Cannot reach the backend. Start mongodb_creation on port 5000.";
    }

    return error.message || "The request failed.";
}

function ManagementPage({ type }) {

    const isUser = type === "User";
    const endpoint = isUser ? "/users" : "/admin";

    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");

    const [form, setForm] = useState(() => getEmptyForm(isUser));
    const [editId, setEditId] = useState(null);
    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [imageActionId, setImageActionId] = useState(null);
    const imageInputRef = useRef(null);
    const editingRecord = editId
        ? records.find((record) => record._id === editId)
        : null;
    const imagePreview = imagePreviewUrl || editingRecord?.fileUrl || "";

    function getEmptyForm(forUser) {
        return forUser
            ? { name: "", email: "", phone: "", age: "" }
            : { name: "", email: "", password: "" };
    }

    // Fetch records
    const fetchRecords = useCallback(async () => {
        setLoading(true);
        try {
            setRecords(await requestRecords(endpoint));
        }
        catch (error) {
            console.error(error);
            setMessage(getRequestError(error));
        }
        finally {
            setLoading(false);
        }
    }, [endpoint]);

    useEffect(() => {
        let isCurrent = true;

        requestRecords(endpoint)
            .then((data) => {
                if (isCurrent) setRecords(data);
            })
            .catch((error) => {
                if (isCurrent) setMessage(getRequestError(error));
            })
            .finally(() => {
                if (isCurrent) setLoading(false);
            });

        return () => {
            isCurrent = false;
        };
    }, [endpoint]);

    useEffect(() => () => {
        if (imagePreviewUrl) {
            URL.revokeObjectURL(imagePreviewUrl);
        }
    }, [imagePreviewUrl]);

    // Handle form inputs
    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        });
    };

    // Clear form
    const clearForm = () => {
        setForm(getEmptyForm(isUser));
        setEditId(null);
        setSelectedImage(null);
        setImagePreviewUrl("");
        if (imageInputRef.current) {
            imageInputRef.current.value = "";
        }
    };

    // Add or update
    const handleSubmit = async (e) => {
        e.preventDefault();
        let imageWarning = "";

        if (selectedImage) {
            const imageError = validateImage(selectedImage);
            if (imageError) {
                setMessage(imageError);
                return;
            }
        }

        setIsSubmitting(true);

        try {
            const userData = {
                name: form.name,
                email: form.email,
                phone: form.phone,
                age: Number(form.age)
            };

            if (editId) {
                const updateData = isUser
                    ? userData
                    : { name: form.name, email: form.email };

                if (!isUser && form.password.trim()) {
                    updateData.password = form.password;
                }

                await API.put(
                    `${endpoint}/${editId}`,
                    updateData
                );

                if (selectedImage) {
                    const imageData = new FormData();
                    imageData.append("file", selectedImage);

                    try {
                        const uploadResponse = await API.post(
                            `${endpoint}/${editId}/upload`,
                            imageData
                        );
                        imageWarning = uploadResponse.data.warning || "";
                    } catch (imageError) {
                        setMessage(
                            `${type} updated, but image upload failed: ${getRequestError(imageError)}`
                        );
                        clearForm();
                        await fetchRecords();
                        return;
                    }
                }

                setMessage(
                    `${type} updated successfully${selectedImage ? " with image" : ""}!${imageWarning ? ` ${imageWarning}` : ""}`
                );
            } else {
                const response = await API.post(endpoint, isUser ? userData : form);
                const createdRecord = response.data.user || response.data.admin;

                if (selectedImage) {
                    const imageData = new FormData();
                    imageData.append("file", selectedImage);

                    try {
                        const uploadResponse = await API.post(
                            `${endpoint}/${createdRecord._id}/upload`,
                            imageData
                        );
                        imageWarning = uploadResponse.data.warning || "";
                    } catch (imageError) {
                        setMessage(
                            `${type} created, but image upload failed: ${getRequestError(imageError)}`
                        );
                        clearForm();
                        await fetchRecords();
                        return;
                    }
                }

                setMessage(
                    `${type} added successfully${selectedImage ? " with image" : ""}!${imageWarning ? ` ${imageWarning}` : ""}`
                );
            }

            clearForm();
            await fetchRecords();

        }
        catch (error) {
            console.error(error);

            setMessage(getRequestError(error));
        } finally {
            setIsSubmitting(false);
        }
    };

    // Edit
    const handleEdit = (record) => {

        setEditId(record._id);

        setForm({
            name: record.name || "",
            email: record.email || "",
            ...(isUser
                ? { phone: record.phone || "", age: String(record.age ?? "") }
                : { password: "" })
        });
        setSelectedImage(null);
        setImagePreviewUrl("");
        if (imageInputRef.current) {
            imageInputRef.current.value = "";
        }

        setMessage("");
    };

    const handleRowImageUpload = async (userId, file) => {
        const imageError = validateImage(file);
        if (imageError) {
            setMessage(imageError);
            return;
        }

        setImageActionId(userId);
        setMessage("");

        try {
            const imageData = new FormData();
            imageData.append("file", file);
            const response = await API.post(`${endpoint}/${userId}/upload`, imageData);
            setMessage(response.data.warning || response.data.message || "Image uploaded successfully!");
            await fetchRecords();
        } catch (error) {
            console.error(error);
            setMessage(getRequestError(error));
        } finally {
            setImageActionId(null);
        }
    };

    const handleDeleteImage = async (userId) => {
        if (!window.confirm("Are you sure you want to delete this image?")) {
            return;
        }

        setImageActionId(userId);
        setMessage("");

        try {
            const response = await API.delete(`${endpoint}/${userId}/upload`);
            setMessage(response.data.warning || response.data.message || "Image deleted successfully!");
            await fetchRecords();
        } catch (error) {
            console.error(error);
            setMessage(getRequestError(error));
        } finally {
            setImageActionId(null);
        }
    };

    // Delete
    const handleDelete = async (id) => {

        if (!window.confirm("Are you sure you want to delete?")) {
            return;
        }

        try {
            const response = await API.delete(`${endpoint}/${id}`);

            setMessage(response.data.warning || `${type} deleted successfully!`);

            await fetchRecords();
        }
        catch (error) {
            console.error(error);

            setMessage(getRequestError(error));
        }
    };

    return (

        <div className="management-page">

            <h1>{type} Management</h1>

            <p className="subtitle">
                Manage your {type.toLowerCase()} records here.
            </p>

            {/* Form */}

            <div className="form-card">

                <h2>
                    {editId ? "Update" : "Add New"} {type}
                </h2>

                <form onSubmit={handleSubmit}>

                    <input
                        type="text"
                        name="name"
                        placeholder="Enter Name"
                        value={form.name}
                        onChange={handleChange}
                        required
                    />

                    <input
                        type="email"
                        name="email"
                        placeholder="Enter Email"
                        value={form.email}
                        onChange={handleChange}
                        required
                    />

                    {isUser ? (
                        <>
                            <input
                                type="tel"
                                name="phone"
                                placeholder="Enter Phone Number"
                                value={form.phone}
                                onChange={handleChange}
                                required
                            />
                            <input
                                type="number"
                                name="age"
                                placeholder="Enter Age (18-100)"
                                value={form.age}
                                onChange={handleChange}
                                min="18"
                                max="100"
                                required
                            />
                        </>
                    ) : (
                        <input
                            type="password"
                            name="password"
                            placeholder={
                                editId
                                    ? "New Password (optional)"
                                    : "Enter Password"
                            }
                            value={form.password}
                            onChange={handleChange}
                            minLength="6"
                            required={!editId}
                        />
                    )}

                    <div className="image-picker">
                        <label htmlFor={`${type.toLowerCase()}-image`}>
                            Profile image <span>(JPG, PNG, or WEBP; max 5 MB)</span>
                        </label>
                        <input
                            ref={imageInputRef}
                            id={`${type.toLowerCase()}-image`}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(event) => {
                                const file = event.target.files?.[0] || null;
                                setSelectedImage(file);
                                setImagePreviewUrl(file ? URL.createObjectURL(file) : "");
                                setMessage("");
                            }}
                        />
                        {imagePreview && (
                            <div className="image-preview">
                                <img
                                    src={imagePreview}
                                    alt={selectedImage ? "Selected profile image preview" : "Current profile image"}
                                />
                                <span className="selected-image-name">
                                    {selectedImage
                                        ? `Selected: ${selectedImage.name}`
                                        : "Current profile image"}
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="form-actions">

                        <button type="submit" className="primary-btn" disabled={isSubmitting}>
                            {isSubmitting ? "Saving..." : `${editId ? "Update" : "Add"} ${type}`}
                        </button>

                        {editId && (
                            <button
                                type="button"
                                className="secondary-btn"
                                onClick={clearForm}
                                disabled={isSubmitting}
                            >
                                Cancel
                            </button>
                        )}

                    </div>

                </form>

                {message && (
                    <p className="message" role="status">{message}</p>
                )}

            </div>

            {/* Records Table */}

            <div className="table-card">

                <h2>All {type}s</h2>

                {loading ? (

                    <p>Loading records...</p>

                ) : (

                    <div className="table-wrapper">

                        <table>

                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    {isUser && <><th>Phone</th><th>Age</th></>}
                                    <th>Image</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                {records.length > 0 ? (

                                    records.map((record) => (

                                        <tr key={record._id}>

                                            <td>{record.name}</td>

                                            <td>{record.email}</td>
                                            {isUser && (
                                                <>
                                                    <td>{record.phone}</td>
                                                    <td>{record.age}</td>
                                                </>
                                            )}
                                            <td className="image-cell">
                                                {record.fileUrl ? (
                                                    <a href={record.fileUrl} target="_blank" rel="noreferrer">
                                                        <img
                                                            className="user-image-thumbnail"
                                                            src={record.fileUrl}
                                                            alt={`${record.name}'s uploaded image`}
                                                        />
                                                    </a>
                                                ) : (
                                                    <span className="no-image">No image</span>
                                                )}
                                                <div className="image-actions">
                                                    <label className="image-upload-btn">
                                                        {imageActionId === record._id ? "Working..." : record.fileUrl ? "Replace image" : "Upload image"}
                                                        <input
                                                            type="file"
                                                            accept="image/jpeg,image/png,image/webp"
                                                            disabled={imageActionId === record._id}
                                                            onChange={(event) => {
                                                                const file = event.target.files?.[0];
                                                                if (file) handleRowImageUpload(record._id, file);
                                                                event.target.value = "";
                                                            }}
                                                        />
                                                    </label>
                                                    {record.fileUrl && (
                                                        <button
                                                            type="button"
                                                            className="delete-image-btn"
                                                            disabled={imageActionId === record._id}
                                                            onClick={() => handleDeleteImage(record._id)}
                                                        >
                                                            Delete image
                                                        </button>
                                                    )}
                                                </div>
                                            </td>

                                            <td>

                                                <button
                                                    className="edit-btn"
                                                    disabled={imageActionId === record._id}
                                                    onClick={() =>
                                                        handleEdit(record)
                                                    }
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    className="delete-btn"
                                                    disabled={imageActionId === record._id}
                                                    onClick={() =>
                                                        handleDelete(record._id)
                                                    }
                                                >
                                                    Delete
                                                </button>

                                            </td>

                                        </tr>

                                    ))

                                ) : (

                                    <tr>
                                        <td colSpan={isUser ? 6 : 4}>
                                            No records found.
                                        </td>
                                    </tr>

                                )}

                            </tbody>

                        </table>

                    </div>

                )}

            </div>

        </div>
    );
}

export default ManagementPage;