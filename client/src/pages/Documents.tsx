import React, { useState, useEffect } from 'react';
import { FileText, Upload, Download, Search, Trash2 } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { DocumentItem, Employee } from '../types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const Documents: React.FC = () => {
  const { currentUser, role } = useAuth();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadData, setUploadData] = useState({
    employeeId: '',
    docType: 'NSSF Card',
    fileName: '',
    fileSize: '1.4 MB',
    category: 'Identification',
    fileData: ''
  });

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const [docs, emps] = await Promise.all([
        api.getDocuments(),
        api.getEmployees()
      ]);
      setDocuments(docs);
      setEmployees(emps);
      if (emps.length > 0 && !uploadData.employeeId) {
        setUploadData(prev => ({ ...prev, employeeId: emps[0].id }));
      }
    } catch (err) {
      console.error('Failed to fetch documents:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleVerify = async (docId: string, status: 'Verified' | 'Rejected') => {
    try {
      const verifier = currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'HR Manager';
      await api.verifyDocument(docId, status, verifier);
      fetchDocuments();
    } catch (err) {
      console.error('Failed to update document status:', err);
    }
  };

  const handleDeleteDocument = async (doc: DocumentItem) => {
    if (!window.confirm(`Delete "${doc.fileName}" permanently from the database and cloud storage?`)) return;
    try {
      await api.deleteDocument(doc.id);
      fetchDocuments();
    } catch (err: any) {
      alert(err.message || 'Failed to delete document');
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    try {
      const dl = await api.getDocumentDownload(doc.id);
      if (dl.mode === 'supabase-signed-url' && dl.signedUrl) {
        window.open(dl.signedUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      if (dl.mode === 'inline-data' && dl.fileData) {
        const link = document.createElement('a');
        link.href = dl.fileData;
        link.download = doc.fileName;
        link.click();
        return;
      }
    } catch (err) {
      console.error('Download error, falling back to metadata receipt:', err);
    }

    const content = `ELEVATE HR COMPLIANCE RECORD\n============================\nDocument ID: ${doc.id}\nType: ${doc.docType}\nFile Name: ${doc.fileName}\nEmployee: ${doc.employeeName} (${doc.employeeId})\nCategory: ${doc.category}\nStatus: ${doc.status}\nVerified By: ${doc.verifiedBy || 'Pending'}\nUploaded: ${doc.uploadedAt}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = doc.fileName.endsWith('.txt') ? doc.fileName : `${doc.fileName}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.uploadDocument({
        ...uploadData,
        fileName: uploadData.fileName || `${uploadData.docType.replace(/\s+/g, '_')}.pdf`
      });
      setIsUploadModalOpen(false);
      setUploadData({
        employeeId: employees[0]?.id || '',
        docType: 'NSSF Card',
        fileName: '',
        fileSize: '1.4 MB',
        category: 'Identification',
        fileData: ''
      });
      fetchDocuments();
    } catch (err: any) {
      alert(err.message || 'Failed to upload document');
    }
  };

  const categories = ['All', 'Identification', 'Work Permit & Visas', 'Legal', 'Career', 'General'];

  const filteredDocs = documents.filter(d => {
    const matchSearch =
      d.employeeName.toLowerCase().includes(search.toLowerCase()) ||
      d.docType.toLowerCase().includes(search.toLowerCase()) ||
      d.fileName.toLowerCase().includes(search.toLowerCase()) ||
      d.employeeId.toLowerCase().includes(search.toLowerCase());
    const matchCat = selectedCategory === 'All' || d.category === selectedCategory;
    return matchSearch && matchCat;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Compliance documents</h1>
          <p className="text-xs text-zinc-500 mt-1">
            NSSF cards, passports, work permits, and contracts stored in private cloud storage.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsUploadModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-accent-600 hover:bg-accent-700 text-white text-xs font-medium rounded-md transition-colors self-start sm:self-auto"
        >
          <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Upload document</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by employee, document type, or file name..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-stone-200 rounded-md text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-accent-600/20 focus:border-accent-600"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={e => setSelectedCategory(e.target.value)}
          className="bg-white border border-stone-200 rounded-md px-3 py-2 text-xs font-medium text-zinc-700 focus:outline-none focus:border-accent-600"
        >
          {categories.map(c => (
            <option key={c} value={c}>
              {c === 'All' ? 'All categories' : c}
            </option>
          ))}
        </select>
      </div>

      {/* Documents Table */}
      <div className="bg-white rounded-lg border border-stone-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-zinc-500 text-xs">Loading documents...</div>
        ) : filteredDocs.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 text-xs">No documents match your filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-zinc-500 border-b border-stone-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Document</th>
                  <th className="px-4 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Uploaded</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredDocs.map(doc => (
                  <tr key={doc.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-start gap-2.5">
                        <FileText className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" strokeWidth={1.75} />
                        <div className="min-w-0">
                          <div className="font-medium text-zinc-900">{doc.docType}</div>
                          <div className="text-zinc-500 font-mono truncate max-w-xs">
                            {doc.fileName}
                            {doc.storagePath && <span className="ml-2 text-accent-600 font-sans">• Cloud bucket</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-zinc-900">{doc.employeeName}</div>
                      <div className="text-zinc-500 font-mono">{doc.employeeId}</div>
                    </td>
                    <td className="px-4 py-3.5 text-zinc-700">{doc.category}</td>
                    <td className="px-4 py-3.5 text-zinc-600 tabular-nums">
                      <div>{doc.uploadedAt}</div>
                      <div className="text-zinc-400">{doc.fileSize}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge status={doc.status} />
                      {doc.verifiedBy && (
                        <div className="text-zinc-400 mt-1">by {doc.verifiedBy}</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {doc.status === 'Pending Verification' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleVerify(doc.id, 'Verified')}
                              className="px-2.5 py-1 bg-accent-600 hover:bg-accent-700 text-white rounded-md font-medium transition-colors"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerify(doc.id, 'Rejected')}
                              className="px-2.5 py-1 bg-white hover:bg-rose-50 text-rose-700 rounded-md font-medium border border-stone-200"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownload(doc)}
                          className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-stone-100 rounded-md transition-colors"
                          title="Download file"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDocument(doc)}
                            className="p-1.5 text-zinc-400 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors"
                            title="Delete document"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload compliance document"
        subtitle="Files upload directly to your private Supabase Storage bucket."
        maxWidth="md"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Employee</label>
            <select
              value={uploadData.employeeId}
              onChange={e => setUploadData({ ...uploadData, employeeId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600"
            >
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} ({emp.id})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Document type</label>
              <select
                value={uploadData.docType}
                onChange={e => setUploadData({ ...uploadData, docType: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600"
              >
                <option value="Foreign Work Permit (MoLVT / FWCMS)">Foreign Work Permit (MoLVT)</option>
                <option value="Passport & EB Visa">Passport &amp; EB Visa</option>
                <option value="NSSF Card">NSSF Member Card</option>
                <option value="National ID / Passport">National ID Card</option>
                <option value="Employment Contract">Employment Contract</option>
                <option value="CV / Resume">CV / Resume</option>
                <option value="Certificate">Certificate</option>
                <option value="Other Document">Other Document</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Category</label>
              <select
                value={uploadData.category}
                onChange={e => setUploadData({ ...uploadData, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600"
              >
                <option value="Work Permit & Visas">Work Permit &amp; Visas</option>
                <option value="Identification">Identification</option>
                <option value="Legal">Legal</option>
                <option value="Career">Career</option>
                <option value="General">General</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">File (.pdf, image, .docx, .xlsx)</label>
            <input
              type="file"
              accept=".pdf,image/*,.docx,.xlsx"
              onChange={e => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  setUploadData(prev => ({
                    ...prev,
                    fileName: file.name,
                    fileData: reader.result as string,
                    fileSize: file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`
                  }));
                };
                reader.readAsDataURL(file);
              }}
              className="w-full text-xs text-zinc-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-stone-200 file:text-xs file:font-medium file:bg-stone-50 file:text-zinc-800 hover:file:bg-stone-100 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">File display name</label>
            <input
              required
              type="text"
              placeholder="e.g. Darith_Sok_NSSF_2026.pdf"
              value={uploadData.fileName}
              onChange={e => setUploadData({ ...uploadData, fileName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-accent-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-100 rounded-md border border-stone-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-accent-600 hover:bg-accent-700 rounded-md"
            >
              Upload &amp; save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
