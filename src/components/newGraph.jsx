import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

const ZoomableEnvironmentalGraph = ({ data, dataType }) => {
  
  const svgRef = useRef();
  const [zoomLevel, setZoomLevel] = useState(1);
  const [currentTransform, setCurrentTransform] = useState({ k: 1, x: 0, y: 0 });
  const [isAnimating, setIsAnimating] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState(null);
  
  // Helper function to calculate average if not provided
  const getAverage = (dayData) => {
    if (dayData.avg !== undefined) {
      return dayData.avg;
    }
    const sum = dayData.values.reduce((acc, val) => acc + val, 0);
    return sum / dayData.values.length;
  };

  // Get the appropriate dataset based on dataType parameter
  const getDataset = () => {
    if (!data || !data[dataType]) {
      console.warn(`Data type '${dataType}' not found in provided data object`);
      return [];
    }
    return data[dataType];
  };

  // Enhanced display properties with gradients and themes
  const getDisplayProperties = () => {
    const defaults = {
      temp: { 
        unit: '°C', 
        title: 'Temperature', 
        colors: ['#3b82f6', '#1d4ed8', '#1e3a8a'],
        emoji: '🌡️',
        theme: 'thermal'
      },
      hum: { 
        unit: '%', 
        title: 'Humidity', 
        colors: ['#06b6d4', '#0891b2', '#164e63'],
        emoji: '💧',
        theme: 'water'
      },
      co2: { 
        unit: 'ppm', 
        title: 'CO2', 
        colors: ['#ef4444', '#dc2626', '#991b1b'],
        emoji: '🌫️',
        theme: 'warning'
      },
      o3: { 
        unit: 'ppb', 
        title: 'Ozone', 
        colors: ['#8b5cf6', '#7c3aed', '#5b21b6'],
        emoji: '☁️',
        theme: 'cosmic'
      },
      pm25: { 
        unit: 'μg/m³', 
        title: 'PM2.5', 
        colors: ['#f59e0b', '#d97706', '#92400e'],
        emoji: '🌪️',
        theme: 'dust'
      },
      pm10: { 
        unit: 'μg/m³', 
        title: 'PM10', 
        colors: ['#f97316', '#ea580c', '#9a3412'],
        emoji: '🏭',
        theme: 'industrial'
      },
      pressure: { 
        unit: 'hPa', 
        title: 'Pressure', 
        colors: ['#0ea5e9', '#0284c7', '#0c4a6e'],
        emoji: '🌀',
        theme: 'atmospheric'
      },
      light: { 
        unit: 'lux', 
        title: 'Light', 
        colors: ['#eab308', '#ca8a04', '#a16207'],
        emoji: '☀️',
        theme: 'solar'
      }
    };
    
    const defaultProps = defaults[dataType.toLowerCase()] || { 
      unit: '', 
      title: dataType.toUpperCase(), 
      colors: ['#6b7280', '#4b5563', '#374151'],
      emoji: '📊',
      theme: 'default'
    };
    
    return defaultProps;
  };

  // Get time interval based on zoom level
  const getTimeInterval = (zoomLevel) => {
    if (zoomLevel >= 8) return { minutes: 15, label: '15 min', detail: 'ultra-fine' };
    if (zoomLevel >= 6) return { minutes: 30, label: '30 min', detail: 'fine' };
    if (zoomLevel >= 4) return { minutes: 60, label: '1 hour', detail: 'medium' };
    if (zoomLevel >= 2) return { minutes: 120, label: '2 hours', detail: 'coarse' };
    return { minutes: 180, label: '3 hours', detail: 'overview' };
  };

  // Get time window based on zoom level
  const getTimeWindow = (zoomLevel) => {
    if (zoomLevel >= 8) return { hours: 3, label: '3 hours', focus: 'immediate' };
    if (zoomLevel >= 6) return { hours: 6, label: '6 hours', focus: 'recent' };
    if (zoomLevel >= 4) return { hours: 8, label: '8 hours', focus: 'extended' };
    if (zoomLevel >= 2) return { hours: 12, label: '12 hours', focus: 'half-day' };
    return { hours: 12, label: '12 hours', focus: 'half-day' };
  };

  useEffect(() => {
    const dataset = getDataset();
    if (!dataset || dataset.length === 0) {
      return;
    }

    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 1000);

    const displayProps = getDisplayProperties();
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 30, right: 40, bottom: 70, left: 70 };
    const width = 800 - margin.left - margin.right;
    const height = 400 - margin.top - margin.bottom;

    // Create gradient definitions
    const defs = svg.append("defs");
    
    // Main gradient for line
    const gradient = defs.append("linearGradient")
      .attr("id", `gradient-${dataType}`)
      .attr("gradientUnits", "userSpaceOnUse")
      .attr("x1", 0).attr("y1", 0)
      .attr("x2", width).attr("y2", 0);
    
    gradient.append("stop")
      .attr("offset", "0%")
      .attr("stop-color", displayProps.colors[0])
      .attr("stop-opacity", 0.8);
    
    gradient.append("stop")
      .attr("offset", "50%")
      .attr("stop-color", displayProps.colors[1])
      .attr("stop-opacity", 1);
    
    gradient.append("stop")
      .attr("offset", "100%")
      .attr("stop-color", displayProps.colors[2])
      .attr("stop-opacity", 0.8);

    // Area gradient
    const areaGradient = defs.append("linearGradient")
      .attr("id", `area-gradient-${dataType}`)
      .attr("gradientUnits", "userSpaceOnUse")
      .attr("x1", 0).attr("y1", 0)
      .attr("x2", 0).attr("y2", height);
    
    areaGradient.append("stop")
      .attr("offset", "0%")
      .attr("stop-color", displayProps.colors[0])
      .attr("stop-opacity", 0.4);
    
    areaGradient.append("stop")
      .attr("offset", "100%")
      .attr("stop-color", displayProps.colors[1])
      .attr("stop-opacity", 0.05);

    // Glow filter
    const filter = defs.append("filter")
      .attr("id", `glow-${dataType}`)
      .attr("x", "-50%")
      .attr("y", "-50%")
      .attr("width", "200%")
      .attr("height", "200%");
    
    filter.append("feGaussianBlur")
      .attr("stdDeviation", "3")
      .attr("result", "coloredBlur");
    
    const feMerge = filter.append("feMerge");
    feMerge.append("feMergeNode").attr("in", "coloredBlur");
    feMerge.append("feMergeNode").attr("in", "SourceGraphic");

    // Get current time interval and window
    const timeInterval = getTimeInterval(zoomLevel);
    const timeWindow = getTimeWindow(zoomLevel);
    
    // Create time-based data points
    const now = new Date();
    const startTime = new Date(now.getTime() - timeWindow.hours * 60 * 60 * 1000);
    
    // Generate data points at specified intervals
    const timeBasedData = [];
    let currentTime = new Date(startTime);
    
    while (currentTime <= now) {
      let closestValue = null;
      let minTimeDiff = Infinity;
      
      dataset.forEach(day => {
        const dayDate = new Date(day.date);
        const dayAverage = getAverage(day);
        
        const dayStart = new Date(dayDate);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(dayDate);
        dayEnd.setHours(23, 59, 59, 999);
        
        if (currentTime >= dayStart && currentTime <= dayEnd) {
          if (timeInterval.minutes <= 60 && day.values && day.values.length > 1) {
            const hoursIntoDay = (currentTime.getTime() - dayStart.getTime()) / (1000 * 60 * 60);
            const readingIndex = Math.floor((hoursIntoDay / 24) * day.values.length);
            const reading = day.values[Math.min(readingIndex, day.values.length - 1)];
            if (reading !== undefined) {
              closestValue = reading;
              minTimeDiff = 0;
            }
          } else {
            closestValue = dayAverage;
            minTimeDiff = 0;
          }
        } else {
          const timeDiff = Math.min(
            Math.abs(currentTime.getTime() - dayStart.getTime()),
            Math.abs(currentTime.getTime() - dayEnd.getTime())
          );
          
          if (timeDiff < minTimeDiff) {
            minTimeDiff = timeDiff;
            closestValue = getAverage(day);
          }
        }
      });
      
      if (closestValue !== null) {
        timeBasedData.push({
          date: new Date(currentTime),
          value: closestValue,
          interval: timeInterval.label,
          id: `point-${currentTime.getTime()}`
        });
      }
      
      currentTime = new Date(currentTime.getTime() + timeInterval.minutes * 60 * 1000);
    }

    const g = svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Add background pattern
    const patternId = `pattern-${dataType}`;
    const pattern = defs.append("pattern")
      .attr("id", patternId)
      .attr("patternUnits", "userSpaceOnUse")
      .attr("width", 20)
      .attr("height", 20);
    
    pattern.append("rect")
      .attr("width", 20)
      .attr("height", 20)
      .attr("fill", displayProps.colors[0])
      .attr("opacity", 0.02);
    
    pattern.append("circle")
      .attr("cx", 10)
      .attr("cy", 10)
      .attr("r", 1)
      .attr("fill", displayProps.colors[1])
      .attr("opacity", 0.1);

    g.append("rect")
      .attr("width", width)
      .attr("height", height)
      .attr("fill", `url(#${patternId})`);

    // Scales
    const xScale = d3.scaleTime()
      .domain([startTime, now])
      .range([0, width]);

    const yScale = d3.scaleLinear()
      .domain(d3.extent(timeBasedData, d => d.value))
      .nice()
      .range([height, 0]);

    // Apply zoom transform to scales
    const zoomedXScale = currentTransform.k === 1 ? xScale : 
      xScale.copy().domain(xScale.domain().map(d => new Date(d.getTime() - currentTransform.x / currentTransform.k * (xScale.domain()[1] - xScale.domain()[0]) / width)));

    // Enhanced line generator with curves
    const line = d3.line()
      .x(d => zoomedXScale(d.date))
      .y(d => yScale(d.value))
      .curve(d3.curveCatmullRom.alpha(0.5));

    // Area generator for fill
    const area = d3.area()
      .x(d => zoomedXScale(d.date))
      .y0(height)
      .y1(d => yScale(d.value))
      .curve(d3.curveCatmullRom.alpha(0.5));

    // Enhanced time format
    let timeFormat;
    if (timeInterval.minutes <= 60) {
      timeFormat = d3.timeFormat("%H:%M");
    } else {
      timeFormat = d3.timeFormat("%m-%d %H:%M");
    }
    
    // Add animated axes with style
    const xAxisGroup = g.append("g")
      .attr("transform", `translate(0,${height})`)
      .style("opacity", 0);
    
    xAxisGroup.transition()
      .duration(800)
      .delay(200)
      .style("opacity", 1)
      .call(d3.axisBottom(zoomedXScale)
        .tickFormat(timeFormat)
        .ticks(Math.max(5, Math.min(12, Math.floor(timeBasedData.length / 3))))
        .tickSizeOuter(0))
      .selectAll("text")
      .style("text-anchor", "end")
      .style("font-family", "'SF Pro Display', system-ui, sans-serif")
      .style("font-size", "11px")
      .style("font-weight", "500")
      .style("fill", "#4b5563")
      .attr("dx", "-.8em")
      .attr("dy", ".15em")
      .attr("transform", "rotate(-45)");

    const yAxisGroup = g.append("g")
      .style("opacity", 0);
    
    yAxisGroup.transition()
      .duration(800)
      .delay(300)
      .style("opacity", 1)
      .call(d3.axisLeft(yScale)
        .tickSizeOuter(0))
      .selectAll("text")
      .style("font-family", "'SF Pro Display', system-ui, sans-serif")
      .style("font-size", "11px")
      .style("font-weight", "500")
      .style("fill", "#4b5563");

    // Enhanced axis labels with icons
    g.append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", 0 - margin.left + 15)
      .attr("x", 0 - (height / 2))
      .attr("dy", "1em")
      .style("text-anchor", "middle")
      .style("font-family", "'SF Pro Display', system-ui, sans-serif")
      .style("font-size", "13px")
      .style("font-weight", "600")
      .style("fill", "#1f2937")
      .text(`${displayProps.emoji} ${displayProps.title} (${displayProps.unit})`);

    g.append("text")
      .attr("transform", `translate(${width / 2}, ${height + margin.bottom - 15})`)
      .style("text-anchor", "middle")
      .style("font-family", "'SF Pro Display', system-ui, sans-serif")
      .style("font-size", "13px")
      .style("font-weight", "600")
      .style("fill", "#1f2937")
      .text("🕐 Time");

    // Enhanced grid with subtle animations
    const xGrid = g.append("g")
      .attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .style("opacity", 0);
    
    xGrid.transition()
      .duration(1000)
      .delay(400)
      .style("opacity", 0.15)
      .call(d3.axisBottom(zoomedXScale)
        .tickSize(-height)
        .tickFormat("")
        .ticks(Math.max(5, Math.min(12, Math.floor(timeBasedData.length / 3))))
      )
      .selectAll("line")
      .style("stroke", displayProps.colors[1])
      .style("stroke-dasharray", "2,4");

    const yGrid = g.append("g")
      .attr("class", "grid")
      .style("opacity", 0);
    
    yGrid.transition()
      .duration(1000)
      .delay(500)
      .style("opacity", 0.15)
      .call(d3.axisLeft(yScale)
        .tickSize(-width)
        .tickFormat("")
      )
      .selectAll("line")
      .style("stroke", displayProps.colors[1])
      .style("stroke-dasharray", "2,4");

    // Add animated area fill
    if (timeBasedData.length > 1) {
      const areaPath = g.append("path")
        .datum(timeBasedData)
        .attr("fill", `url(#area-gradient-${dataType})`)
        .attr("d", area)
        .style("opacity", 0);

      areaPath.transition()
        .duration(1200)
        .delay(600)
        .style("opacity", 1);
    }

    // Add the main line with animation
    if (timeBasedData.length > 1) {
      const mainPath = g.append("path")
        .datum(timeBasedData)
        .attr("fill", "none")
        .attr("stroke", `url(#gradient-${dataType})`)
        .attr("stroke-width", Math.max(3, Math.min(5, zoomLevel / 2)))
        .attr("stroke-linecap", "round")
        .attr("stroke-linejoin", "round")
        .attr("filter", `url(#glow-${dataType})`)
        .attr("d", line)
        .style("opacity", 0);

      // Animate line drawing
      const totalLength = mainPath.node().getTotalLength();
      
      mainPath
        .attr("stroke-dasharray", totalLength + " " + totalLength)
        .attr("stroke-dashoffset", totalLength)
        .style("opacity", 1)
        .transition()
        .duration(2000)
        .delay(700)
        .ease(d3.easeQuadInOut)
        .attr("stroke-dashoffset", 0);
    }

    // Enhanced data points with hover effects
    const dots = g.selectAll(".dot")
      .data(timeBasedData)
      .enter().append("g")
      .attr("class", "dot-group")
      .attr("transform", d => `translate(${zoomedXScale(d.date)}, ${yScale(d.value)})`);

    // Outer glow circle
    dots.append("circle")
      .attr("class", "dot-glow")
      .attr("r", 0)
      .attr("fill", displayProps.colors[0])
      .style("opacity", 0.3)
      .transition()
      .duration(800)
      .delay((d, i) => 1000 + i * 50)
      .attr("r", Math.max(8, Math.min(12, zoomLevel * 1.5)));

    // Main dot
    dots.append("circle")
      .attr("class", "dot")
      .attr("r", 0)
      .attr("fill", displayProps.colors[1])
      .attr("stroke", "white")
      .attr("stroke-width", 2)
      .style("cursor", "pointer")
      .transition()
      .duration(600)
      .delay((d, i) => 1200 + i * 50)
      .attr("r", Math.max(4, Math.min(7, zoomLevel)));

    // Add interactive hover effects
    dots
      .on("mouseover", function(event, d) {
        setHoveredPoint(d.id);
        
        d3.select(this).select(".dot")
          .transition()
          .duration(200)
          .attr("r", Math.max(6, Math.min(10, zoomLevel * 1.2)))
          .attr("stroke-width", 3);

        d3.select(this).select(".dot-glow")
          .transition()
          .duration(200)
          .attr("r", Math.max(12, Math.min(18, zoomLevel * 2)))
          .style("opacity", 0.5);

        // Enhanced tooltip
        const tooltip = d3.select("body").append("div")
          .attr("class", "tooltip")
          .style("position", "absolute")
          .style("background", "linear-gradient(135deg, rgba(0, 0, 0, 0.9), rgba(0, 0, 0, 0.8))")
          .style("color", "white")
          .style("padding", "12px 16px")
          .style("border-radius", "12px")
          .style("font-family", "'SF Pro Display', system-ui, sans-serif")
          .style("font-size", "13px")
          .style("font-weight", "500")
          .style("pointer-events", "none")
          .style("z-index", "1000")
          .style("box-shadow", "0 8px 32px rgba(0, 0, 0, 0.3)")
          .style("backdrop-filter", "blur(10px)")
          .style("border", `1px solid ${displayProps.colors[0]}40`)
          .style("opacity", 0);

        tooltip.html(`
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
            <span style="font-size: 16px;">${displayProps.emoji}</span>
            <strong>${displayProps.title}</strong>
          </div>
          <div style="margin-bottom: 4px;">
            📅 ${d.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
          </div>
          <div style="margin-bottom: 4px;">
            🕐 ${d.date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
          </div>
          <div style="margin-bottom: 4px;">
            📊 <strong style="color: ${displayProps.colors[0]};">${d.value.toFixed(1)}${displayProps.unit}</strong>
          </div>
          <div style="font-size: 11px; opacity: 0.8;">
            ⚡ ${d.interval} intervals
          </div>
        `)
          .style("left", (event.pageX + 15) + "px")
          .style("top", (event.pageY - 10) + "px")
          .transition()
          .duration(200)
          .style("opacity", 1);
      })
      .on("mouseout", function(event, d) {
        setHoveredPoint(null);
        
        d3.select(this).select(".dot")
          .transition()
          .duration(200)
          .attr("r", Math.max(4, Math.min(7, zoomLevel)))
          .attr("stroke-width", 2);

        d3.select(this).select(".dot-glow")
          .transition()
          .duration(200)
          .attr("r", Math.max(8, Math.min(12, zoomLevel * 1.5)))
          .style("opacity", 0.3);

        d3.selectAll(".tooltip")
          .transition()
          .duration(200)
          .style("opacity", 0)
          .remove();
      });

    // Enhanced zoom behavior
    const zoom = d3.zoom()
      .scaleExtent([1, 10])
      .on("zoom", (event) => {
        const newZoomLevel = event.transform.k;
        setZoomLevel(newZoomLevel);
        setCurrentTransform(event.transform);
      });

    svg.call(zoom);

    // Add subtle pulsing animation for current data
    if (timeBasedData.length > 0) {
      const lastDot = d3.select(dots.nodes()[dots.size() - 1]);
      lastDot.select(".dot-glow")
        .transition()
        .duration(2000)
        .ease(d3.easeSinInOut)
        .attr("r", Math.max(12, Math.min(18, zoomLevel * 2)))
        .style("opacity", 0.6)
        .transition()
        .duration(2000)
        .ease(d3.easeSinInOut)
        .attr("r", Math.max(8, Math.min(12, zoomLevel * 1.5)))
        .style("opacity", 0.3)
        .on("end", function repeat() {
          d3.select(this)
            .transition()
            .duration(2000)
            .ease(d3.easeSinInOut)
            .attr("r", Math.max(12, Math.min(18, zoomLevel * 2)))
            .style("opacity", 0.6)
            .transition()
            .duration(2000)
            .ease(d3.easeSinInOut)
            .attr("r", Math.max(8, Math.min(12, zoomLevel * 1.5)))
            .style("opacity", 0.3)
            .on("end", repeat);
        });
    }

  }, [data, dataType, zoomLevel, currentTransform]);

  const timeInterval = getTimeInterval(zoomLevel);
  const timeWindow = getTimeWindow(zoomLevel);
  const displayProps = getDisplayProperties();

  // Show error message if data is not available
  if (!data || !data[dataType]) {
    return (
      <div style={{ 
        padding: '30px', 
        fontFamily: "'SF Pro Display', system-ui, sans-serif",
        textAlign: 'center',
        background: 'linear-gradient(135deg, #fef2f2, #fee2e2)',
        border: '1px solid #fecaca',
        borderRadius: '20px',
        boxShadow: '0 8px 32px rgba(239, 68, 68, 0.1)'
      }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>😵</div>
        <h3 style={{ color: '#dc2626', margin: '0 0 12px 0', fontSize: '18px', fontWeight: '600' }}>
          Data Not Available
        </h3>
        <p style={{ color: '#7f1d1d', margin: '0 0 16px 0', fontSize: '14px' }}>
          No data found for "{dataType}" in the provided dataset.
        </p>
        <div style={{ 
          padding: '12px 16px',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          borderRadius: '12px',
          fontSize: '12px',
          color: '#991b1b'
        }}>
          <strong>Available data types:</strong> {data ? Object.keys(data).join(', ') : 'None'}
        </div>
      </div>
    );
  }

  return (
    <div style={{ 
      padding: '24px', 
      fontFamily: "'SF Pro Display', system-ui, sans-serif",
      background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
      borderRadius: '24px',
      boxShadow: '0 20px 60px rgba(0, 0, 0, 0.1)'
    }}>
      {/* Enhanced Header */}
      <div style={{ 
        marginBottom: '24px',
        padding: '24px',
        background: `linear-gradient(135deg, ${displayProps.colors[0]}15 0%, ${displayProps.colors[1]}10 100%)`,
        borderRadius: '20px',
        border: `1px solid ${displayProps.colors[0]}20`,
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Background pattern */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundImage: `radial-gradient(circle at 20% 80%, ${displayProps.colors[0]}08 0%, transparent 50%), radial-gradient(circle at 80% 20%, ${displayProps.colors[1]}08 0%, transparent 50%)`,
          pointerEvents: 'none'
        }}></div>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <h2 style={{ 
            margin: '0 0 16px 0', 
            color: '#1f2937',
            fontSize: '24px',
            fontWeight: '700',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <span style={{ fontSize: '32px' }}>{displayProps.emoji}</span>
            {displayProps.title} Monitoring
            <div style={{
              padding: '4px 12px',
              background: `${displayProps.colors[0]}20`,
              borderRadius: '12px',
              fontSize: '12px',
              fontWeight: '600',
              color: displayProps.colors[2],
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Live
            </div>
          </h2>
          
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '16px', 
            fontSize: '14px',
            fontWeight: '500'
          }}>
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              padding: '12px 16px',
              background: 'rgba(255, 255, 255, 0.8)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.2)'
            }}>
              <div style={{ 
                width: '12px', 
                height: '12px', 
                background: `linear-gradient(135deg, ${displayProps.colors[0]}, ${displayProps.colors[1]})`,
                borderRadius: '50%',
                boxShadow: `0 0 8px ${displayProps.colors[0]}40`
              }}></div>
              <span>⏱️ {timeInterval.label}</span>
            </div>
            
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              padding: '12px 16px',
              background: 'rgba(255, 255, 255, 0.8)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.2)'
            }}>
              <span>🪟 {timeWindow.label}</span>
            </div>
            
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              padding: '12px 16px',
              background: 'rgba(255, 255, 255, 0.8)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.2)'
            }}>
              <span>🔍 {zoomLevel.toFixed(1)}x</span>
            </div>
            
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              padding: '12px 16px',
              background: `${displayProps.colors[0]}15`,
              borderRadius: '12px',
              border: `1px solid ${displayProps.colors[0]}30`
            }}>
              <span>📊 {data[dataType].length} days</span>
            </div>
            
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px',
              padding: '12px 16px',
              background: 'linear-gradient(135deg, #e0f2fe, #b3e5fc)',
              borderRadius: '12px',
              border: '1px solid #81d4fa'
            }}>
              <span>💡 Scroll to zoom</span>
            </div>
          </div>
          
          {/* Animated progress bar */}
          <div style={{ 
            marginTop: '16px',
            height: '6px',
            backgroundColor: 'rgba(255, 255, 255, 0.3)',
            borderRadius: '3px',
            overflow: 'hidden',
            position: 'relative'
          }}>
            <div style={{
              height: '100%',
              width: `${(zoomLevel / 10) * 100}%`,
              background: `linear-gradient(90deg, ${displayProps.colors[0]}, ${displayProps.colors[1]}, ${displayProps.colors[2]})`,
              borderRadius: '3px',
              transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: `0 0 10px ${displayProps.colors[0]}60`
            }}></div>
            
            {/* Animated shimmer effect */}
            <div style={{
              position: 'absolute',
              top: 0,
              left: '-100%',
              width: '100%',
              height: '100%',
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)',
              animation: isAnimating ? 'shimmer 1.5s ease-in-out infinite' : 'none'
            }}></div>
          </div>
        </div>
      </div>
      
      {/* Enhanced Graph Container */}
      <div style={{ 
        border: '1px solid rgba(226, 232, 240, 0.8)',
        borderRadius: '20px',
        overflow: 'hidden',
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.7))',
        backdropFilter: 'blur(20px)',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.5)'
      }}>
        <svg
          ref={svgRef}
          width="800"
          height="400"
          style={{ 
            display: 'block',
            cursor: 'grab',
            background: 'transparent'
          }}
        ></svg>
      </div>
      
      {/* Enhanced Footer Info */}
      <div style={{ 
        marginTop: '20px',
        padding: '20px',
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.8), rgba(248, 250, 252, 0.8))',
        borderRadius: '16px',
        border: '1px solid rgba(226, 232, 240, 0.5)',
        backdropFilter: 'blur(10px)'
      }}>
        <div style={{ 
          fontSize: '13px',
          color: '#64748b',
          textAlign: 'center',
          lineHeight: '1.6'
        }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            gap: '24px',
            flexWrap: 'wrap',
            marginBottom: '12px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '16px' }}>🎯</span>
              <strong>Smart Zoom:</strong> Dynamic intervals & windows
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '16px' }}>⚡</span>
              <strong>Real-time:</strong> Live data visualization
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '16px' }}>🎨</span>
              <strong>Interactive:</strong> Hover for details
            </div>
          </div>
          
          <div style={{ 
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            fontSize: '12px'
          }}>
            <div style={{ 
              padding: '12px',
              background: 'rgba(59, 130, 246, 0.1)',
              borderRadius: '10px',
              border: '1px solid rgba(59, 130, 246, 0.2)'
            }}>
              <strong>🔍 Zoom In:</strong><br/>
              15min intervals, 3h window → 30min, 6h window
            </div>
            <div style={{ 
              padding: '12px',
              background: 'rgba(16, 185, 129, 0.1)',
              borderRadius: '10px',
              border: '1px solid rgba(16, 185, 129, 0.2)'
            }}>
              <strong>🔍 Zoom Out:</strong><br/>
              1h intervals, 8h window → 2h, 12h → 3h, 12h window
            </div>
          </div>
        </div>
      </div>
      
      {/* Add CSS animations */}
      <style jsx>{`
        @keyframes shimmer {
          0% { left: -100%; }
          100% { left: 100%; }
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.6; }
        }
      `}</style>
    </div>
  );
};

// Enhanced Demo component
const NewGraph = ({data, dataType}) => {
  return (
    <div style={{ 
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px'
    }}>
      <div style={{ 
        maxWidth: '900px',
        margin: '0 auto'
      }}>
        <div style={{ 
          padding: '16px 24px', 
          background: 'rgba(255, 255, 255, 0.1)', 
          marginBottom: '24px',
          borderRadius: '16px',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ 
              fontSize: '24px',
              background: 'rgba(255, 255, 255, 0.2)',
              borderRadius: '12px',
              padding: '8px',
              backdropFilter: 'blur(10px)'
            }}>🌟</span>
            <div>
              <h1 style={{ 
                margin: 0,
                color: 'white',
                fontSize: '20px',
                fontWeight: '700',
                fontFamily: "'SF Pro Display', system-ui, sans-serif"
              }}>
                Creative Environmental Monitor
              </h1>
              <p style={{ 
                margin: 0,
                color: 'rgba(255, 255, 255, 0.8)',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                Interactive • Animated • Beautiful
              </p>
            </div>
          </div>
          
          <div style={{ 
            padding: '8px 16px', 
            background: 'rgba(255, 255, 255, 0.15)',
            borderRadius: '12px',
            fontSize: '13px',
            fontWeight: '600',
            color: 'white',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.2)'
          }}>
            🚀 Past 12 hours default | Smart zoom intervals
          </div>
        </div>
        
        <ZoomableEnvironmentalGraph 
          data={data}
          dataType={dataType}
        />
      </div>
    </div>
  );
};

export default NewGraph;