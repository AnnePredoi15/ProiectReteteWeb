import { useEffect, useRef, useState } from 'react';
import './App.css';

const CATEGORY_MAP = {
  'mic dejun': 'breakfast',
  'pui': 'chicken',
  'paste': 'pasta',
  'plăcintă': 'pie',
  'placinta': 'pie',
};

const FAV_STORAGE_KEY = 'bucatarie_rosie_favorites';

const normalizeQueryForApi = (term) => {
  const normalized = term.trim().toLowerCase();
  return CATEGORY_MAP[normalized] || term.trim();
};

const extractIngredients = (meal) => {
  if (!meal) return [];
  const list = [];
  for (let i = 1; i <= 20; i += 1) {
    const ingredient = meal[`strIngredient${i}`]?.trim();
    const measure = meal[`strMeasure${i}`]?.trim();
    if (ingredient) {
      list.push(measure ? `${measure} ${ingredient}` : ingredient);
    }
  }
  return list;
};

function App() {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('home');
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem(FAV_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [recipes, setRecipes] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedMeal, setSelectedMeal] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignoră erorile în mod privat
    }
  }, [favorites]);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setShowToast(true);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setShowToast(false);
    }, 3000);
  };

  const fetchRecipes = async (apiQuery, mode = 'ingredient') => {
    setActiveTab('home');
    setHasSearched(true);
    setLoading(true);
    setErrorMsg('');

    try {
      const url =
        mode === 'category'
          ? `https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(apiQuery)}`
          : `https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(apiQuery)}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error('Eroare la rețea');
      const data = await res.json();
      let meals = data.meals || [];

      if (mode === 'ingredient' && meals.length === 0) {
        const fallbackRes = await fetch(
          `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(apiQuery)}`
        );
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          meals = fallbackData.meals || [];
        }
      }

      setRecipes(meals);
      triggerToast(
        meals.length
          ? `Am găsit ${meals.length} rețete pentru "${apiQuery}".`
          : `Nu s-au găsit rețete pentru "${apiQuery}".`
      );
    } catch {
      setRecipes([]);
      setErrorMsg('Nu am putut încărca rețetele. Verifică conexiunea.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    const normalized = searchTerm.trim().toLowerCase();
    if (CATEGORY_MAP[normalized] === 'breakfast') {
      fetchRecipes('Breakfast', 'category');
      return;
    }
    fetchRecipes(normalizeQueryForApi(searchTerm), 'ingredient');
  };

  const handleTagClick = (labelRo, queryEn, mode = 'ingredient') => {
    setSearchTerm(labelRo);
    fetchRecipes(queryEn, mode);
  };

  const openRecipeModal = async (idMeal, fallbackMeal = null) => {
    setModalLoading(true);
    setSelectedMeal(fallbackMeal);

    try {
      const res = await fetch(
        `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(idMeal)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.meals && data.meals[0]) {
          setSelectedMeal(data.meals[0]);
        }
      }
    } finally {
      setModalLoading(false);
    }
  };

  const handleRandomRecipe = async () => {
    setActiveTab('home');
    setHasSearched(true);
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('https://www.themealdb.com/api/json/v1/1/random.php');
      if (!res.ok) throw new Error('Eroare la rețea');
      const data = await res.json();
      const meals = data.meals || [];
      setRecipes(meals);
      if (meals[0]) {
        openRecipeModal(meals[0].idMeal, meals[0]);
      }
    } catch {
      setErrorMsg('Nu am putut încărca o rețetă aleatorie.');
    } finally {
      setLoading(false);
    }
  };

  const toggleFavorite = (meal) => {
    setFavorites((prev) => {
      const exists = prev.some((item) => item.idMeal === meal.idMeal);
      if (exists) {
        triggerToast(`Eliminat din favorite: ${meal.strMeal}`);
        return prev.filter((item) => item.idMeal !== meal.idMeal);
      }
      triggerToast(`Adăugat la favorite: ${meal.strMeal}`);
      return [
        ...prev,
        {
          idMeal: meal.idMeal,
          strMeal: meal.strMeal,
          strMealThumb: meal.strMealThumb,
          strCategory: meal.strCategory || '',
          strArea: meal.strArea || '',
        },
      ];
    });
  };

  const displayedRecipes = activeTab === 'favorites' ? favorites : recipes;
  const showStatsBanner =
    activeTab === 'favorites' ? favorites.length > 0 : hasSearched && !loading;

  return (
    <>
      <div id="toast" className={`toast ${showToast ? 'show' : ''}`}>
        {toastMessage}
      </div>

      <nav className="navbar">
        <div className="nav-brand">
          <span className="logo-icon">🍲</span>
          <span className="logo-text">Bucătăria Roșie</span>
        </div>
        <div className="nav-links">
          <button
            type="button"
            className={`nav-btn ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            🏠 Acasă
          </button>
          <button
            type="button"
            className={`nav-btn ${activeTab === 'favorites' ? 'active' : ''}`}
            onClick={() => setActiveTab('favorites')}
          >
            ❤️ Favorite (<span id="fav-count">{favorites.length}</span>)
          </button>
        </div>
      </nav>

      <div className="container">
        <header id="main-header">
          <h1>Descoperă rețete delicioase</h1>
          <p>Găsește inspirație rapidă pentru fiecare masă din zi</p>
        </header>

        <main id="main-content">
          <form id="search-form" onSubmit={handleSearchSubmit}>
            <div className="input-wrapper">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                id="search-input"
                placeholder="Caută rețetă sau ingredient (ex: chicken, pasta, pie)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="search-submit-btn">Caută</button>
          </form>

          <div className="suggestions">
            <p>Categorii populare și opțiuni:</p>
            <div className="suggestion-buttons">
              <button
                type="button"
                className="tag-btn"
                onClick={() => handleTagClick('Mic Dejun', 'Breakfast', 'category')}
              >
                🍳 Mic Dejun
              </button>
              <button
                type="button"
                className="tag-btn"
                onClick={() => handleTagClick('Pui', 'chicken', 'ingredient')}
              >
                🍗 Pui
              </button>
              <button
                type="button"
                className="tag-btn"
                onClick={() => handleTagClick('Paste', 'pasta', 'ingredient')}
              >
                🍝 Paste
              </button>
              <button
                type="button"
                className="tag-btn"
                onClick={() => handleTagClick('Plăcintă', 'pie', 'ingredient')}
              >
                🥧 Plăcintă
              </button>
              <button
                type="button"
                className="tag-btn random-btn"
                id="random-recipe-btn"
                onClick={handleRandomRecipe}
              >
                🎲 Rețetă Aleatorie
              </button>
            </div>
          </div>

          {showStatsBanner && (
            <div id="stats-banner" className="stats-banner">
              <p>
                {activeTab === 'favorites' ? 'Rețete favorite: ' : 'Rezultate găsite: '}
                <span id="results-counter">{displayedRecipes.length}</span> rețete
              </p>
            </div>
          )}

          {loading && <p className="message">Se încarcă rețetele...</p>}
          {!loading && errorMsg && <p className="message">{errorMsg}</p>}
          {!loading && !errorMsg && activeTab === 'favorites' && favorites.length === 0 && (
            <p className="message">Nu ai încă rețete salvate la favorite.</p>
          )}

          <div id="results-container" className="recipes-grid">
            {displayedRecipes.map((meal) => {
              const isFav = favorites.some((item) => item.idMeal === meal.idMeal);
              return (
                <article key={meal.idMeal} className="recipe-card">
                  <img src={meal.strMealThumb} alt={meal.strMeal} />
                  <div className="recipe-info">
                    <h3>{meal.strMeal}</h3>
                    {(meal.strCategory || meal.strArea) && (
                      <p>{[meal.strCategory, meal.strArea].filter(Boolean).join(' • ')}</p>
                    )}
                  </div>
                  <div className="card-buttons">
                    <button
                      type="button"
                      className="recipe-btn"
                      onClick={() => openRecipeModal(meal.idMeal, meal)}
                    >
                      Vezi rețeta
                    </button>
                    <button
                      type="button"
                      className={`fav-btn ${isFav ? 'active' : ''}`}
                      onClick={() => toggleFavorite(meal)}
                    >
                      {isFav ? '❤️' : '🤍'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      </div>

      <div
        id="recipe-modal"
        className="modal"
        style={{ display: selectedMeal ? 'flex' : 'none' }}
        onClick={() => setSelectedMeal(null)}
      >
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <span className="close-btn" onClick={() => setSelectedMeal(null)}>
            &times;
          </span>
          <div id="modal-body">
            {modalLoading && !selectedMeal?.strInstructions && <p>Se încarcă detaliile...</p>}
            {selectedMeal && (
              <>
                <h2>{selectedMeal.strMeal}</h2>
                <img src={selectedMeal.strMealThumb} alt={selectedMeal.strMeal} />
                {extractIngredients(selectedMeal).length > 0 && (
                  <>
                    <h4>Ingrediente</h4>
                    <ul>
                      {extractIngredients(selectedMeal).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
                {selectedMeal.strInstructions && (
                  <>
                    <h4>Instrucțiuni</h4>
                    <p>{selectedMeal.strInstructions}</p>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default App;
