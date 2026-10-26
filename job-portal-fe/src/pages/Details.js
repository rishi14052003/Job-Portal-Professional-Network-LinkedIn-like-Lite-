import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loginSuccess } from "../redux/userSlice.js";
import { useNavigate } from "react-router-dom";
import { Building, Pencil, User } from "lucide-react";
import "../design/style.css";

import api from '../utils/axiosInstance.js';
import { MAX_EXPERIENCE_YEARS } from '../components/ExperienceInput.js';

import FreelancerSkillFields from '../components/FreelancerSkillFields.js';
import { useFreelancerMotion } from '../components/FreelancerWorkspace.js';

function Details() {
  const user = useSelector((state) => state.user);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [age, setAge] = useState(
    user.age !== undefined && user.age !== null ? String(user.age) : ""
  );
  const [role, setRole] = useState(user.role || "");
  const [companyName, setCompanyName] = useState("");
  const [location, setLocation] = useState("");
  const [skills, setSkills] = useState("");
  const [experience, setExperience] = useState("");
  const [companyList, setCompanyList] = useState(user.companies || []);
  const [skillsList, setSkillsList] = useState(user.skillsList || []);
  const [error, setError] = useState("");
  const [editingIndex, setEditingIndex] = useState(null);
  const [entrySaved, setEntrySaved] = useState(false);
  const isFreelancer = role === "freelancer";
  const root = useFreelancerMotion(isFreelancer);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Function to get full name
  const getFullName = (firstName, lastName) => {
    return `${firstName} ${lastName}`.trim();
  };

  useEffect(() => {
    setCompanyList(user.companies || []);
    setSkillsList(user.skillsList || []);
    setRole(user.role || "");
    
    // Split existing name into first and last name
    if (user.name) {
      const nameParts = user.name.trim().split(' ');
      setFirstName(nameParts[0] || "");
      setLastName(nameParts.slice(1).join(' ') || "");
    } else {
      setFirstName("");
      setLastName("");
    }
    
    setAge(user.age !== undefined && user.age !== null ? String(user.age) : "");
    setCompanyName(user.companies?.length ? "" : user.companyName || "");
    setLocation(user.companies?.length ? "" : user.location || "");
  }, [user]);

  useEffect(() => {
    if (user && user.user_email && user.detailsCompleted) {
      if (user.role === "company") navigate("/companypage");
      else if (user.role === "freelancer") navigate("/freelancerpage");
    }
  }, [user, navigate]);

  const handleSave = async () => {
    if (editingIndex !== null) {
      setError("Save or cancel your edit before saving your profile.");
      return;
    }
    const ageNumber = age === "" ? NaN : Number(age);
    if (!firstName || !lastName || age === "" || isNaN(ageNumber) || role === "") {
      setError("Please fill in all fields");
      return;
    }
    if (ageNumber < 18 || ageNumber > 65) {
      setError("Age must be between 18 and 65");
      return;
    }
    let finalCompanyList = [];
    if (role === "company") {
      finalCompanyList = companyList;
      const draft = { companyName: companyName.trim(), location: location.trim() };
      if (draft.companyName || draft.location) {
        if (!draft.companyName || !draft.location) {
          setError("Please provide company name and location");
          return;
        }
        finalCompanyList = [...companyList, draft];
      }
      if (!finalCompanyList.length) {
        setError("Please add at least one company");
        return;
      }
    }
    if (isFreelancer && (skills.trim() || experience !== "")) {
      setError("Add the skill before saving your profile.");
      return;
    }
    if (isFreelancer && skillsList.length === 0) {
      setError("Please add at least one skill");
      return;
    }

    const userDetails = {
      user_email: user.user_email,
      name: getFullName(firstName, lastName),
      age: ageNumber,
      role,
      companyName: finalCompanyList[0]?.companyName || null,
      location: finalCompanyList[0]?.location || null,
      skillsList: role === "freelancer" ? skillsList : [],
      companies: finalCompanyList,
    };

    try {
      const { data } = await api.put('/users/update', userDetails);
      const updatedUser = { ...user, ...data.userDetails };
      dispatch(loginSuccess(updatedUser));
      if (role === "company") navigate("/companypage");
      else navigate("/freelancerpage");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save your profile.");
    }
  };

  const finishEntry = (saved) => {
    setEditingIndex(null);
    setEntrySaved(saved);
    setError("");
  };

  const cancelEdit = () => {
    if (role === "company") {
      setCompanyName("");
      setLocation("");
    } else {
      setSkills("");
      setExperience("");
    }
    finishEntry(false);
  };

  const changeRole = (nextRole) => {
    if (editingIndex !== null) cancelEdit();
    else finishEntry(false);
    setRole(nextRole);
  };

  const editEntry = (index) => {
    setEditingIndex(index);
    setEntrySaved(false);
    setError("");
    if (role === "company") {
      setCompanyName(companyList[index].companyName);
      setLocation(companyList[index].location);
    } else {
      setSkills(skillsList[index].skills);
      setExperience(String(skillsList[index].experience));
    }
  };

  const handleCompanyAddOrSave = () => {
    if (!companyName.trim() || !location.trim()) {
      setError("Please provide company name and location");
      return;
    }
    const entry = { companyName: companyName.trim(), location: location.trim() };
    setCompanyList(prev => editingIndex === null ? [...prev, entry] : prev.map((item, i) => i === editingIndex ? entry : item));
    setCompanyName("");
    setLocation("");
    finishEntry(true);
  };

  const handleSkillAddOrSave = () => {
    setEntrySaved(false);
    if (Number(experience) > MAX_EXPERIENCE_YEARS) return;
    if (!skills.trim() || experience === "") {
      setError("Please provide skills and experience");
      return;
    }
    const expNum = Number(experience);
    if (isNaN(expNum) || expNum < 0) {
      setError("Experience cannot be negative");
      return;
    }
    const entry = { skills: skills.trim(), experience: expNum };
    setSkillsList(prev => editingIndex === null ? [...prev, entry] : prev.map((item, i) => i === editingIndex ? entry : item));
    setSkills("");
    setExperience("");
    finishEntry(true);
  };

  return (
    <div ref={root} className={isFreelancer ? "page-layout fl-onboarding" : "page-layout"}>
      <div className="page-header" data-enter>
        <h1 className="page-title">{isFreelancer ? "Complete your freelancer profile" : "Complete Your Profile"}</h1>
        {!isFreelancer && <p className="page-subtitle">Tell us about yourself to get started with Workaholic</p>}
      </div>

      <div className="form-container" data-enter>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
        >
          <div className="form-section">
            <h2 className="section-title">Basic Information</h2>
            
            <div className="form-group">
              <label htmlFor="profile-first-name" className="form-label">First Name</label>
              <input
                id="profile-first-name"
                type="text"
                placeholder="Enter your first name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="input"
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="profile-last-name" className="form-label">Last Name</label>
              <input
                id="profile-last-name"
                type="text"
                placeholder="Enter your last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="input"
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="profile-age" className="form-label">Age</label>
              <input
                id="profile-age"
                type="number"
                min="18"
                max="65"
                placeholder="Enter your age"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="input"
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Role</label>
              <div className="role-group">
                <div className="role-option">
                  <input
                    type="radio"
                    id="company"
                    name="role"
                    value="company"
                    checked={role === "company"}
                    onChange={(e) => changeRole(e.target.value)}
                  />
                  <label htmlFor="company">
                    <Building size={20} />
                    Company
                  </label>
                </div>
                <div className="role-option">
                  <input
                    type="radio"
                    id="freelancer"
                    name="role"
                    value="freelancer"
                    checked={role === "freelancer"}
                    onChange={(e) => changeRole(e.target.value)}
                  />
                  <label htmlFor="freelancer">
                    <User size={20} />
                    Freelancer
                  </label>
                </div>
              </div>
            </div>
          </div>

          {role === "company" && (
            <div className="form-section" onChange={() => setEntrySaved(false)}>
              <h2 className="section-title">Company Information</h2>
              
              <div className="form-group">
                <label htmlFor="details-company-name" className="form-label">Company Name</label>
                <input
                  type="text"
                  id="details-company-name"
                  placeholder="Enter company name"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="details-company-location" className="form-label">Location</label>
                <input
                  type="text"
                  id="details-company-location"
                  placeholder="Enter location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="input"
                />
              </div>
              <div className="button-row">
                <button
                  type="button"
                  onClick={handleCompanyAddOrSave}
                  className="button primary"
                >
                  {editingIndex === null ? "Add Company" : "Save changes"}
                </button>
                {editingIndex !== null && <button type="button" className="button secondary" onClick={cancelEdit}>Cancel</button>}
              </div>

              <ul className="output company-list">
                {companyList.map((item, index) => (
                  <li key={index} className="entry-item">
                    <div className="entry-text">
                      <strong>Company Name:</strong> {item.companyName}
                    </div>
                    <div className="entry-text">
                      <strong>Location:</strong> {item.location}
                    </div>
                    <button type="button" className="details-edit" aria-label={`Edit company ${item.companyName}`} onClick={() => editEntry(index)} disabled={editingIndex !== null}>
                      <Pencil size={14} aria-hidden="true" /> Edit
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {role === "freelancer" && (
            <div className="form-section" onChange={() => setEntrySaved(false)}>
              <h2 className="section-title">Skills & Experience</h2>
              
              <FreelancerSkillFields
                skill={skills}
                experience={experience}
                onSkillChange={setSkills}
                onExperienceChange={setExperience}
              />
              <div className="button-row">
                <button
                  type="button"
                  onClick={handleSkillAddOrSave}
                  className="button primary"
                >
                  {editingIndex === null ? "Add Skill" : "Save changes"}
                </button>
                {editingIndex !== null && <button type="button" className="button secondary" onClick={cancelEdit}>Cancel</button>}
              </div>
              
              <ul className="fl-skills">
                {skillsList.map((item, index) => (
                  <li key={index} className="fl-skill-row">
                    <div><h3>{item.skills}</h3><p>{item.experience} {Number(item.experience) === 1 ? 'year' : 'years'} of experience</p></div>
                    <button type="button" className="fl-link" aria-label={`Edit skill ${item.skills}`} onClick={() => editEntry(index)} disabled={editingIndex !== null}>Edit</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {entrySaved && <div className="alert alert-success" role="status">Data Saved Successfully !</div>}
          {error && <div className="alert alert-error" role="alert">{error}</div>}

          <div className="button-row">
            <button type="submit" className="button primary">
              Save Details
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Details;
