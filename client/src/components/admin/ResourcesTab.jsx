import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function ResourcesTab() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    capacity: 20,
    slotDuration: 120,
    startHour: 8,
    endHour: 22,
    imageUrl: '',
  });
  const [selectedResource, setSelectedResource] = useState(null);
  const [rules, setRules] = useState([]);
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [ruleFormData, setRuleFormData] = useState({
    dayOfWeek: 1,
    startTime: '08:00',
    endTime: '22:00',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
  });

  useEffect(() => {
    loadResources();
  }, []);

  const loadResources = async () => {
    try {
      setLoading(true);
      const res = await api.get('/resources');
      setResources(res.data.resources || []);
    } catch (err) {
      toast.error('Failed to load resources');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadRules = async (resourceId) => {
    try {
      const res = await api.get(`/resources/${resourceId}/rules`);
      setRules(res.data.rules || []);
    } catch (err) {
      toast.error('Failed to load rules');
    }
  };

  const handleSelectResource = (resource) => {
    setSelectedResource(resource);
    loadRules(resource.id);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'capacity' || name === 'slotDuration' || name === 'startHour' || name === 'endHour'
        ? parseInt(value)
        : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/resources/${editingId}`, formData);
        toast.success('Resource updated successfully');
      } else {
        await api.post('/resources', formData);
        toast.success('Resource created successfully');
      }
      setShowAddForm(false);
      setEditingId(null);
      setFormData({
        name: '',
        description: '',
        capacity: 20,
        slotDuration: 120,
        startHour: 8,
        endHour: 22,
        imageUrl: '',
      });
      loadResources();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save resource');
    }
  };

  const handleEdit = (resource) => {
    setEditingId(resource.id);
    setFormData({
      name: resource.name,
      description: resource.description || '',
      capacity: resource.capacity,
      slotDuration: resource.slotDuration,
      startHour: resource.startHour,
      endHour: resource.endHour,
      imageUrl: resource.imageUrl || '',
    });
    setShowAddForm(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this resource?')) return;

    try {
      await api.delete(`/resources/${id}`);
      toast.success('Resource deleted successfully');
      loadResources();
      if (selectedResource?.id === id) {
        setSelectedResource(null);
        setRules([]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete resource');
    }
  };

  const handleRuleInputChange = (e) => {
    const { name, value } = e.target;
    setRuleFormData((prev) => ({
      ...prev,
      [name]: name === 'dayOfWeek' ? parseInt(value) : value,
    }));
  };

  const handleRuleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/resources/${selectedResource.id}/rules`, {
        ...ruleFormData,
        endDate: ruleFormData.endDate || null,
      });
      toast.success('Recurring rule added successfully');
      setShowRuleForm(false);
      setRuleFormData({
        dayOfWeek: 1,
        startTime: '08:00',
        endTime: '22:00',
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
      });
      loadRules(selectedResource.id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add rule');
    }
  };

  const handleDeleteRule = async (ruleId) => {
    if (!confirm('Are you sure you want to delete this rule?')) return;

    try {
      await api.delete(`/resources/${selectedResource.id}/rules/${ruleId}`);
      toast.success('Rule deleted successfully');
      loadRules(selectedResource.id);
    } catch (err) {
      toast.error('Failed to delete rule');
    }
  };

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Resources List */}
      <div className="col-span-12 lg:col-span-5">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-lg">Lab Resources</h3>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="btn btn-primary btn-sm"
            >
              {showAddForm ? 'Cancel' : '+ Add Resource'}
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleSubmit} className="mb-6 p-4 bg-gray-50 rounded-lg">
              <h4 className="font-medium mb-3">{editingId ? 'Edit Resource' : 'New Resource'}</h4>
              <div className="grid gap-3">
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Resource Name (e.g., Microscope A)"
                  className="input"
                  required
                />
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Description"
                  className="input"
                  rows="2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    name="capacity"
                    value={formData.capacity}
                    onChange={handleInputChange}
                    placeholder="Capacity"
                    className="input"
                    min="1"
                    required
                  />
                  <input
                    type="number"
                    name="slotDuration"
                    value={formData.slotDuration}
                    onChange={handleInputChange}
                    placeholder="Slot Duration (min)"
                    className="input"
                    min="15"
                    max="480"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    name="startHour"
                    value={formData.startHour}
                    onChange={handleInputChange}
                    placeholder="Start Hour (0-23)"
                    className="input"
                    min="0"
                    max="23"
                    required
                  />
                  <input
                    type="number"
                    name="endHour"
                    value={formData.endHour}
                    onChange={handleInputChange}
                    placeholder="End Hour (1-24)"
                    className="input"
                    min="1"
                    max="24"
                    required
                  />
                </div>
                <input
                  type="text"
                  name="imageUrl"
                  value={formData.imageUrl}
                  onChange={handleInputChange}
                  placeholder="Image URL (optional)"
                  className="input"
                />
                <div className="flex gap-2">
                  <button type="submit" className="btn btn-primary flex-1">
                    {editingId ? 'Update' : 'Create'}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setShowAddForm(false);
                        setFormData({
                          name: '',
                          description: '',
                          capacity: 20,
                          slotDuration: 120,
                          startHour: 8,
                          endHour: 22,
                          imageUrl: '',
                        });
                      }}
                      className="btn btn-secondary"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}

          {loading ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {resources.map((resource) => (
                <div
                  key={resource.id}
                  className={`p-3 border rounded-lg cursor-pointer transition ${
                    selectedResource?.id === resource.id
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-gray-200 hover:border-primary-300'
                  }`}
                  onClick={() => handleSelectResource(resource)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">{resource.name}</h4>
                      <p className="text-sm text-gray-600 mt-1">{resource.description}</p>
                      <div className="flex gap-4 mt-2 text-xs text-gray-500">
                        <span>Capacity: {resource.capacity}</span>
                        <span>Slot: {resource.slotDuration}min</span>
                        <span>Hours: {resource.startHour}:00-{resource.endHour}:00</span>
                      </div>
                    </div>
                    <div className="flex gap-1 ml-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(resource);
                        }}
                        className="text-blue-600 hover:text-blue-800 px-2 py-1 text-sm"
                      >
                        Edit
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(resource.id);
                        }}
                        className="text-red-600 hover:text-red-800 px-2 py-1 text-sm"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recurring Rules */}
      <div className="col-span-12 lg:col-span-7">
        <div className="card">
          <h3 className="font-semibold text-lg mb-4">
            Recurring Availability Rules
            {selectedResource && ` - ${selectedResource.name}`}
          </h3>

          {!selectedResource ? (
            <p className="text-gray-500 text-sm">Select a resource to manage its availability rules</p>
          ) : (
            <>
              <button
                onClick={() => setShowRuleForm(!showRuleForm)}
                className="btn btn-primary btn-sm mb-4"
              >
                {showRuleForm ? 'Cancel' : '+ Add Rule'}
              </button>

              {showRuleForm && (
                <form onSubmit={handleRuleSubmit} className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <h4 className="font-medium mb-3">New Availability Rule</h4>
                  <div className="grid gap-3">
                    <select
                      name="dayOfWeek"
                      value={ruleFormData.dayOfWeek}
                      onChange={handleRuleInputChange}
                      className="input"
                      required
                    >
                      {dayNames.map((day, idx) => (
                        <option key={idx} value={idx}>
                          {day}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="time"
                        name="startTime"
                        value={ruleFormData.startTime}
                        onChange={handleRuleInputChange}
                        className="input"
                        required
                      />
                      <input
                        type="time"
                        name="endTime"
                        value={ruleFormData.endTime}
                        onChange={handleRuleInputChange}
                        className="input"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-sm text-gray-600">Start Date</label>
                        <input
                          type="date"
                          name="startDate"
                          value={ruleFormData.startDate}
                          onChange={handleRuleInputChange}
                          className="input"
                          required
                        />
                      </div>
                      <div>
                        <label className="text-sm text-gray-600">End Date (optional)</label>
                        <input
                          type="date"
                          name="endDate"
                          value={ruleFormData.endDate}
                          onChange={handleRuleInputChange}
                          className="input"
                        />
                      </div>
                    </div>
                    <button type="submit" className="btn btn-primary">
                      Add Rule
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {rules.length === 0 ? (
                  <p className="text-gray-500 text-sm">No recurring rules defined</p>
                ) : (
                  rules.map((rule) => (
                    <div key={rule.id} className="p-3 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900">
                            {dayNames[rule.dayOfWeek]} • {rule.startTime} - {rule.endTime}
                          </p>
                          <p className="text-sm text-gray-600 mt-1">
                            Active: {new Date(rule.startDate).toLocaleDateString()}
                            {rule.endDate && ` - ${new Date(rule.endDate).toLocaleDateString()}`}
                          </p>
                        </div>
                        <button
                          onClick={() => handleDeleteRule(rule.id)}
                          className="text-red-600 hover:text-red-800 px-2 py-1 text-sm"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
