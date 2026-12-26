// Municipalities, ward counts, and approximate GPS centers per District
const DISTRICT_MUNICIPALITIES = {
  Kathmandu: [
    { name: 'Nagarjun', wards: 10, lat: 27.7219, lng: 85.2764 },
    { name: 'Kathmandu Metro', wards: 32, lat: 27.7172, lng: 85.324 },
    { name: 'Budhanilkantha', wards: 13, lat: 27.7654, lng: 85.3653 },
    { name: 'Tokha', wards: 11, lat: 27.7621, lng: 85.3256 },
    { name: 'Tarakeshwar', wards: 11, lat: 27.7689, lng: 85.2912 },
    { name: 'Kirtipur', wards: 10, lat: 27.6789, lng: 85.2775 },
    { name: 'Chandragiri', wards: 15, lat: 27.6941, lng: 85.2422 },
    { name: 'Gokarneshwor', wards: 9, lat: 27.7378, lng: 85.3883 },
    { name: 'Kageshwori Manohara', wards: 9, lat: 27.7254, lng: 85.4012 },
    { name: 'Dakshinkali', wards: 9, lat: 27.6104, lng: 85.2647 },
    { name: 'Shankharapur', wards: 9, lat: 27.7332, lng: 85.4628 },
  ],
  Lalitpur: [
    { name: 'Lalitpur Metro', wards: 29, lat: 27.6644, lng: 85.3188 },
    { name: 'Mahalaxmi', wards: 10, lat: 27.6512, lng: 85.3522 },
    { name: 'Godawari', wards: 14, lat: 27.5994, lng: 85.3649 },
    { name: 'Konjyosom', wards: 5, lat: 27.521, lng: 85.344 },
    { name: 'Bagmati', wards: 7, lat: 27.498, lng: 85.321 },
  ],
  Bhaktapur: [
    { name: 'Bhaktapur', wards: 10, lat: 27.671, lng: 85.4298 },
    { name: 'Madhyapur Thimi', wards: 9, lat: 27.6815, lng: 85.3879 },
    { name: 'Suryabinayak', wards: 10, lat: 27.6602, lng: 85.4264 },
    { name: 'Changunarayan', wards: 9, lat: 27.7163, lng: 85.4278 },
  ],
  Kaski: [
    { name: 'Pokhara Metro', wards: 33, lat: 28.2096, lng: 83.9856 },
    { name: 'Annapurna', wards: 11, lat: 28.296, lng: 83.829 },
    { name: 'Machhapuchchhre', wards: 9, lat: 28.348, lng: 83.954 },
  ],
  Morang: [
    { name: 'Biratnagar Metro', wards: 19, lat: 26.4525, lng: 87.2718 },
    { name: 'Sundarharaicha', wards: 12, lat: 26.647, lng: 87.372 },
    { name: 'Belbari', wards: 11, lat: 26.663, lng: 87.416 },
  ],
  Sunsari: [
    { name: 'Itahari', wards: 20, lat: 26.6646, lng: 87.2718 },
    { name: 'Dharan', wards: 20, lat: 26.812, lng: 87.283 },
    { name: 'Inaruwa', wards: 10, lat: 26.605, lng: 87.147 },
  ],
  Chitwan: [
    { name: 'Bharatpur Metro', wards: 29, lat: 27.6833, lng: 84.4333 },
    { name: 'Ratnanagar', wards: 16, lat: 27.624, lng: 84.514 },
    { name: 'Khairahani', wards: 13, lat: 27.614, lng: 84.565 },
  ],
  Rupandehi: [
    { name: 'Butwal', wards: 19, lat: 27.7006, lng: 83.4483 },
    { name: 'Siddharthanagar', wards: 13, lat: 27.506, lng: 83.455 },
    { name: 'Tilottama', wards: 17, lat: 27.629, lng: 83.465 },
  ],
  Jhapa: [
    { name: 'Birtamod', wards: 10, lat: 26.642, lng: 87.989 },
    { name: 'Mechinagar', wards: 15, lat: 26.651, lng: 88.148 },
    { name: 'Damak', wards: 10, lat: 26.669, lng: 87.694 },
  ],
  Kavrepalanchok: [
    { name: 'Banepa', wards: 14, lat: 27.6298, lng: 85.5214 },
    { name: 'Dhulikhel', wards: 12, lat: 27.6221, lng: 85.556 },
    { name: 'Panauti', wards: 12, lat: 27.585, lng: 85.518 },
  ],
};

module.exports = { DISTRICT_MUNICIPALITIES };
